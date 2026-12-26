"""Direct replacements for legacy WordPress pages with a matching destination."""

MEDIA_REDIRECTS = {
    "glass-bead": "/media-types/glass-bead-blasting/",
    "blasting-soda": "/media-types/soda-blasting/",
    "walnut": "/media-types/walnut-shell-blasting/",
    "crushed-glass": "/media-types/",
    "aluminum-oxide": "/media-types/",
}

REDIRECTS = {"/ublast-ca/": "/", "/portfolio_item/number-one/": "/examples/"}
for media, new_path in MEDIA_REDIRECTS.items():
    for suffix in ("", "1"):
        REDIRECTS[f"/media-types/{media}{suffix}/"] = new_path
