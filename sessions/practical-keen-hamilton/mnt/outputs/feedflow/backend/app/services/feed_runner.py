"""
Feed Runner Service
Запускає повний pipeline: download → parse → enrich → generate → upload → save stats
Це — портована і адаптована логіка з kasta_feed_generator.py
"""
import re
import time
import html
import logging
import json
import hashlib
import urllib.parse
import tempfile
import os
from datetime import datetime
from pathlib import Path

import requests
from lxml import etree

log = logging.getLogger(__name__)

try:
    from bs4 import BeautifulSoup
    _BS4_OK = True
except ImportError:
    _BS4_OK = False


# ── Category keywords (same as in script) ─────────────────────
CATEGORY_MAP = [
    ("стиральн", 1001, "Пральні машини"), ("пральн", 1001, "Пральні машини"),
    ("холодильн", 1002, "Холодильники"), ("морозильн", 1003, "Морозильники"),
    ("посудомийн", 1004, "Посудомийні машини"), ("посудомоечн", 1004, "Посудомийні машини"),
    ("кондицiонер", 1005, "Кондиціонери"), ("кондиционер", 1005, "Кондиціонери"),
    ("духовк", 1006, "Духові шафи"), ("варочн", 1007, "Варильні поверхні"),
    ("плита", 1007, "Варильні поверхні"), ("витяжк", 1008, "Витяжки"),
    ("вытяжк", 1008, "Витяжки"), ("бойлер", 1010, "Водонагрівачі"),
    ("микроволн", 2001, "Мікрохвильові печі"), ("мiкрохвил", 2001, "Мікрохвильові печі"),
    ("мультиварк", 2002, "Мультиварки"), ("кавоварк", 2003, "Кавомашини"),
    ("кавомашин", 2003, "Кавомашини"), ("кофемашин", 2003, "Кавомашини"),
    ("кофеварк", 2003, "Кавомашини"), ("чайник", 2004, "Чайники"),
    ("блендер", 2005, "Блендери"), ("миксер", 2006, "Міксери"),
    ("мiксер", 2006, "Міксери"), ("тостер", 2007, "Тостери"),
    ("пылесос", 2008, "Пилососи"), ("пилосос", 2008, "Пилососи"),
    ("утюг", 2009, "Праски"), ("праска", 2009, "Праски"),
    ("мясорубк", 2011, "М'ясорубки"), ("соковижималк", 2012, "Соковижималки"),
    ("хлiбопiчк", 2013, "Хлібопічки"), ("аерогриль", 2014, "Аерогрилі"),
    ("фен", 3001, "Фени"), ("эпилятор", 3002, "Епілятори"),
    ("епiлятор", 3002, "Епілятори"), ("бритв", 3003, "Бритви та тримери"),
    ("тример", 3003, "Бритви та тримери"), ("телевизор", 4001, "Телевізори"),
    ("телевiзор", 4001, "Телевізори"), ("монитор", 4002, "Монітори"),
    ("монiтор", 4002, "Монітори"), ("колонк", 4004, "Акустичні системи"),
    ("наушник", 4005, "Навушники"), ("навушник", 4005, "Навушники"),
    ("ноутбук", 5001, "Ноутбуки"), ("планшет", 5002, "Планшети"),
    ("смартфон", 5003, "Смартфони"), ("телефон", 5003, "Смартфони"),
    ("принтер", 5004, "Принтери"), ("роутер", 5008, "Роутери"),
    ("hdd", 5009, "Жорсткі диски"), ("ssd", 5010, "SSD-накопичувачі"),
]
DEFAULT_CAT = (9999, "Інше")

STOPWORDS = [
    "приват", "передоплат", "предоплат", "розпродаж", "распродажа",
    "rozetka", "б/у", "б.у",
]


def _normalize_uk(t: str) -> str:
    return t.replace("і", "i").replace("ї", "i").replace("є", "e")


_CAT_LOOKUP = {_normalize_uk(kw.lower()): (cid, cn) for kw, cid, cn in CATEGORY_MAP}


def _map_category(path: str):
    if not path:
        return DEFAULT_CAT
    p = _normalize_uk(path.lower())
    for kw, val in _CAT_LOOKUP.items():
        if kw in p:
            return val
    return DEFAULT_CAT


def _clean_text(t: str, max_len=5000) -> str:
    if not t:
        return ""
    t = html.unescape(t)
    t = re.sub(r"<[^>]+>", " ", t)
    for sw in STOPWORDS:
        if sw in t.lower():
            t = re.sub(r"[^.!?\n]*" + re.escape(sw) + r"[^.!?\n]*[.!?\n]?", " ", t, flags=re.IGNORECASE)
    return re.sub(r"\s{2,}", " ", t).strip()[:max_len]


def _safe_float(v) -> float:
    try:
        return float(str(v).replace(",", ".").replace(" ", ""))
    except Exception:
        return 0.0


def _safe_int(v) -> int:
    try:
        return max(0, int(_safe_float(v)))
    except Exception:
        return 0


def _make_offer_id(raw: str) -> str:
    r = re.sub(r"[^A-Za-z0-9_\-]", "_", raw.strip())
    return r if r.replace("_", "") else "id_" + hashlib.md5(raw.encode()).hexdigest()[:8]


def _web_get(url, accept="application/json", retries=3):
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": accept,
        "Accept-Language": "uk-UA,uk;q=0.9",
    }
    for i in range(1, retries + 1):
        try:
            return requests.get(url, headers=headers, timeout=20)
        except Exception as e:
            if i < retries:
                time.sleep(2 * i)
            else:
                raise


def _enrich_rozetka(vendor, article, delay=1.2):
    try:
        q = urllib.parse.quote(f"{vendor} {article}")
        resp = _web_get(f"https://search.rozetka.com.ua/ua/search/api/v6/?text={q}&section_id=0&page=1")
        time.sleep(delay)
        if resp.status_code != 200:
            return None
        goods = resp.json().get("data", {}).get("goods", [])
        if not goods:
            return None
        good_id = goods[0].get("id")
        if not good_id:
            return None

        resp2 = _web_get(f"https://rozetka.com.ua/api/product-api/v4/goods/get-description?goodsId={good_id}&lang=ua")
        time.sleep(delay)
        if resp2.status_code != 200:
            return None
        cdata = resp2.json().get("data", {})

        params = {}
        for section in cdata.get("sections", []):
            for char in section.get("characteristics", []):
                nm = char.get("title") or char.get("name", "")
                vl = char.get("value") or char.get("val", "")
                if nm and vl:
                    params[nm] = str(vl)[:500]

        if not params:
            for group in cdata.get("characteristics", []):
                for char in group.get("chars", []):
                    nm = char.get("name", "")
                    vals = char.get("values", [])
                    if nm and vals:
                        params[nm] = ", ".join(str(v.get("value", "")) for v in vals if v.get("value"))[:500]

        result = {}
        if cdata.get("title"):
            result["name_ua"] = cdata["title"]
        for dk in ("description", "old_description", "short_description"):
            if cdata.get(dk):
                result["description_ua"] = _clean_text(cdata[dk])
                break
        if params:
            result["params"] = params
        return result or None
    except Exception:
        return None


def enrich_product(vendor, article, sources=None, delay=1.2):
    """Try Rozetka → Comfy → Brain, return merged params."""
    if not vendor or not article:
        return None
    sources = sources or ["rozetka", "comfy", "brain"]
    merged = {"params": {}}

    if "rozetka" in sources:
        rz = _enrich_rozetka(vendor, article, delay)
        if rz:
            merged["params"].update(rz.get("params", {}))
            if rz.get("name_ua"):
                merged["name_ua"] = rz["name_ua"]
            if rz.get("description_ua"):
                merged["description_ua"] = rz["description_ua"]

    return merged if merged["params"] else None


def _read_categories(src: str) -> dict:
    cats = {}
    for _, el in etree.iterparse(src, events=("end",), tag="category", recover=True):
        cid = (el.get("id") or "").strip()
        parent = (el.get("parentId") or "").strip() or None
        name = (el.text or "").strip()
        cats[cid] = {"name": name, "parent": parent}
        el.clear()
    return cats


def _cat_path(cat_id, cats, depth=5):
    parts, cur, seen = [], cat_id, set()
    while cur and cur not in seen and len(parts) < depth:
        seen.add(cur)
        c = cats.get(cur)
        if not c:
            break
        if c["name"]:
            parts.insert(0, c["name"])
        cur = c["parent"]
    return " > ".join(parts)


def generate_xml(
    src_path: str,
    dst_path: str,
    config: dict,
    enrich_cache: dict = None,
    progress_cb=None,
) -> dict:
    """Generate Kasta-compatible XML from supplier feed.

    config keys: price_multiplier, old_price_ratio, min_price, max_price,
                 available_only, enrichment_enabled, enrichment_sources,
                 shop_name, min_params, min_desc_len, delay
    """
    if enrich_cache is None:
        enrich_cache = {}

    cats = _read_categories(src_path)
    pm = config.get("price_multiplier", 1.0)
    opr = config.get("old_price_ratio", 1.15)
    min_p = config.get("min_price", 100)
    max_p = config.get("max_price", 0)
    avail_only = config.get("available_only", True)
    enrich = config.get("enrichment_enabled", True)
    sources = config.get("enrichment_sources", ["rozetka", "comfy", "brain"])
    shop_name = config.get("shop_name", "MyShop")
    min_params = config.get("min_params", 6)
    min_desc = config.get("min_desc_len", 150)
    delay = config.get("delay", 1.2)

    now = datetime.now().strftime("%Y-%m-%d %H:%M")
    root = etree.Element("yml_catalog")
    root.set("date", now)
    shop = etree.SubElement(root, "shop")
    etree.SubElement(shop, "name").text = shop_name
    curs = etree.SubElement(shop, "currencies")
    ce = etree.SubElement(curs, "currency")
    ce.set("id", "UAH")
    ce.set("rate", "1")
    cats_el = etree.SubElement(shop, "categories")
    offers_el = etree.SubElement(shop, "offers")

    stats = {
        "total": 0, "included": 0,
        "skip_unavail": 0, "skip_no_photo": 0, "skip_no_price": 0,
        "skip_stopword": 0, "skip_price_range": 0,
        "enriched": 0, "cats_used": {},
    }
    seen_ids = set()

    def sub(parent, tag, text=""):
        el = etree.SubElement(parent, tag)
        el.text = str(text) if text is not None else ""
        return el

    for _, elem in etree.iterparse(src_path, events=("end",), tag="offer", recover=True):
        stats["total"] += 1
        avail = (elem.get("available") or "true").lower()
        if avail_only and avail not in ("true", "1", "yes"):
            stats["skip_unavail"] += 1
            elem.clear()
            continue

        pics = [p.text.strip() for p in elem.findall("picture") if p.text and p.text.strip().startswith("http")]
        if not pics:
            stats["skip_no_photo"] += 1
            elem.clear()
            continue

        cost = _safe_float(elem.findtext("price") or "0")
        if cost <= 0:
            stats["skip_no_price"] += 1
            elem.clear()
            continue

        sale = round(cost * pm)
        old_p = round(sale * opr)
        if old_p <= sale:
            old_p = sale + 1
        if min_p and sale < min_p:
            stats["skip_price_range"] += 1
            elem.clear()
            continue
        if max_p and sale > max_p:
            stats["skip_price_range"] += 1
            elem.clear()
            continue

        name_ua = (elem.findtext("name_ua") or elem.findtext("name_uk") or elem.findtext("name_ru") or elem.findtext("name") or "").strip()
        name_ua = _clean_text(name_ua, 250)
        if not name_ua:
            elem.clear()
            continue

        raw_id = (elem.get("id") or "").strip()
        offer_id = _make_offer_id(raw_id)
        if offer_id in seen_ids:
            offer_id += "_" + hashlib.md5(raw_id.encode()).hexdigest()[:4]
        seen_ids.add(offer_id)

        sup_cat_id = (elem.findtext("categoryId") or "").strip()
        kcat_id, kcat_name = _map_category(_cat_path(sup_cat_id, cats))
        stats["cats_used"][kcat_id] = kcat_name

        article = (elem.findtext("article") or elem.findtext("vendorCode") or raw_id).strip()
        vendor = (elem.findtext("vendor") or "Без бренду").strip() or "Без бренду"
        desc_ua = _clean_text(elem.findtext("description_ua") or elem.findtext("description") or "")

        stock_raw = (elem.findtext("quantity_in_stock") or elem.findtext("stock_quantity") or "").strip()
        stock = _safe_int(stock_raw) if stock_raw else (10 if avail in ("true", "1") else 0)
        if avail in ("true", "1") and stock == 0:
            stock = 1

        has_color = has_size = False
        weight_kg = dims_cm = None
        regular = []

        for p in elem.findall("param"):
            pn = (p.get("name") or "").strip()
            pv = _clean_text((p.text or "").strip(), 500)
            if not pn or not pv:
                continue
            pn_norm = _normalize_uk(pn.lower())
            if any(k in pn_norm for k in ["колiр", "колір", "цвет", "color"]):
                has_color = True
                regular.append((pn, pv))
            elif any(k in pn_norm for k in ["вага", "вес", "weight"]) and "упак" in pn_norm:
                weight_kg = pv
            elif any(k in pn_norm for k in ["габарит", "dimension"]) and "упак" in pn_norm:
                dims_cm = pv
            elif any(k in pn_norm for k in ["розмiр", "розмір", "размер", "size"]):
                has_size = True
                regular.append((pn, pv))
            else:
                regular.append((pn, pv))

        # Enrichment
        if enrich and article and vendor != "Без бренду":
            needs = len(regular) < min_params or len(desc_ua) < min_desc
            if needs:
                cache_key = f"{vendor}_{article}".lower().strip()
                rz = enrich_cache.get(cache_key)
                if rz is None:
                    rz = enrich_product(vendor, article, sources, delay)
                    enrich_cache[cache_key] = rz
                if rz:
                    stats["enriched"] += 1
                    if len(rz.get("description_ua", "")) > len(desc_ua):
                        desc_ua = rz["description_ua"]
                    existing = {_normalize_uk(n.lower()) for n, _ in regular}
                    for pn, pv in rz.get("params", {}).items():
                        if _normalize_uk(pn.lower()) not in existing:
                            regular.append((pn, pv))
                            existing.add(_normalize_uk(pn.lower()))
                            pn_norm = _normalize_uk(pn.lower())
                            if any(k in pn_norm for k in ["колiр", "колір", "цвет", "color"]):
                                has_color = True
                            if any(k in pn_norm for k in ["розмiр", "розмір", "размер", "size"]):
                                has_size = True

        # Build offer XML
        o = etree.SubElement(offers_el, "offer")
        o.set("id", offer_id)
        o.set("available", "true" if stock > 0 else "false")
        sub(o, "currencyId", "UAH")
        sub(o, "categoryId", str(kcat_id))
        sub(o, "price", str(int(sale)))
        sub(o, "old_price", str(int(old_p)))
        sub(o, "stock_quantity", str(stock))
        for pic in pics[:20]:
            sub(o, "picture", pic)
        sub(o, "vendor", vendor)
        sub(o, "article", article)
        if name_ua:
            sub(o, "name_ua", name_ua)
            sub(o, "name_ru", name_ua)
        if desc_ua:
            sub(o, "description_ua", desc_ua)

        if not has_color:
            pe = etree.SubElement(o, "param")
            pe.set("name", "Колір")
            pe.text = "комбінований"
        if not has_size:
            pe = etree.SubElement(o, "param")
            pe.set("name", "Розмір")
            pe.text = "-"
        if weight_kg:
            pe = etree.SubElement(o, "param")
            pe.set("name", "Вага в упаковці, кг")
            pe.text = weight_kg
        if dims_cm:
            pe = etree.SubElement(o, "param")
            pe.set("name", "Габарити в упаковці, см")
            pe.text = dims_cm
        for pn, pv in regular[:50]:
            pe = etree.SubElement(o, "param")
            pe.set("name", pn)
            pe.text = pv

        stats["included"] += 1
        elem.clear()

        if progress_cb and stats["included"] % 200 == 0:
            progress_cb(stats["included"])

    # Categories
    for cid, cname in sorted(stats["cats_used"].items()):
        c = etree.SubElement(cats_el, "category")
        c.set("id", str(cid))
        c.text = cname

    etree.ElementTree(root).write(dst_path, xml_declaration=True, encoding="UTF-8", pretty_print=True)
    return stats


async def run_feed_update(feed_id: str, job_id: str):
    """Background task: download → generate → upload → update DB."""
    from app.database import AsyncSessionLocal
    from app.models.feed import SupplierFeed, OutputFeed, JobRun
    from sqlalchemy import select

    log.info("Starting feed update: feed=%s job=%s", feed_id, job_id)

    async with AsyncSessionLocal() as db:
        # Mark job as running
        job_result = await db.execute(select(JobRun).where(JobRun.id == job_id))
        job = job_result.scalar_one_or_none()
        if not job:
            return
        job.status = "running"
        job.started_at = datetime.utcnow()
        await db.commit()

        # Load feed config
        feed_result = await db.execute(select(SupplierFeed).where(SupplierFeed.id == feed_id))
        feed = feed_result.scalar_one_or_none()
        if not feed:
            return

        try:
            with tempfile.TemporaryDirectory() as tmpdir:
                src_path = os.path.join(tmpdir, "supplier.xml")
                dst_path = os.path.join(tmpdir, "kasta_feed.xml")

                # Download supplier feed
                log.info("Downloading feed from %s", feed.url)
                headers = {"User-Agent": "Mozilla/5.0 FeedFlow/1.0"}
                with requests.get(feed.url, headers=headers, timeout=300, stream=True) as resp:
                    resp.raise_for_status()
                    with open(src_path, "wb") as f:
                        for chunk in resp.iter_content(65536):
                            f.write(chunk)

                # Generate XML
                config = {
                    "price_multiplier": feed.price_multiplier,
                    "old_price_ratio": feed.old_price_ratio,
                    "min_price": feed.min_price,
                    "max_price": feed.max_price,
                    "available_only": feed.available_only,
                    "enrichment_enabled": feed.enrichment_enabled,
                    "enrichment_sources": feed.enrichment_sources or ["rozetka"],
                    "shop_name": "FeedFlow",
                }

                stats = generate_xml(src_path, dst_path, config)
                file_size_mb = os.path.getsize(dst_path) / 1024 / 1024

                # Upload to R2 (or local fallback)
                public_url = await _upload_feed(feed_id, dst_path)

                # Update output feed record
                output_result = await db.execute(
                    select(OutputFeed).where(
                        OutputFeed.supplier_feed_id == feed_id,
                        OutputFeed.marketplace == "kasta",
                    )
                )
                output = output_result.scalar_one_or_none()
                if not output:
                    output = OutputFeed(supplier_feed_id=feed_id, marketplace="kasta")
                    db.add(output)

                output.public_url = public_url
                output.file_size_mb = round(file_size_mb, 2)
                output.products_count = stats["included"]
                output.enriched_count = stats.get("enriched", 0)
                output.stats_json = stats
                output.status = "ready"
                output.updated_at = datetime.utcnow()

                # Update feed last_run
                feed.last_run_at = datetime.utcnow()
                feed.status = "active"

                # Mark job done
                job.status = "done"
                job.finished_at = datetime.utcnow()
                job.products_processed = stats["included"]
                job.enriched_count = stats.get("enriched", 0)
                job.stats_json = stats

                await db.commit()
                log.info("Feed update done: %d products", stats["included"])

        except Exception as e:
            log.error("Feed update failed: %s", e, exc_info=True)
            job.status = "error"
            job.finished_at = datetime.utcnow()
            job.error_message = str(e)
            feed.status = "error"
            await db.commit()


async def _upload_feed(feed_id: str, local_path: str) -> str:
    """Upload feed XML to Cloudflare R2 and return public URL."""
    from app.config import settings

    if not settings.R2_ACCESS_KEY:
        # Dev mode: return local file reference
        return f"/feeds/{feed_id}/kasta_feed.xml"

    import boto3
    s3 = boto3.client(
        "s3",
        endpoint_url=settings.R2_ENDPOINT,
        aws_access_key_id=settings.R2_ACCESS_KEY,
        aws_secret_access_key=settings.R2_SECRET_KEY,
    )
    key = f"feeds/{feed_id}/kasta_feed.xml"
    with open(local_path, "rb") as f:
        s3.upload_fileobj(f, settings.R2_BUCKET, key, ExtraArgs={"ContentType": "application/xml"})

    return f"{settings.R2_PUBLIC_URL}/{key}"
