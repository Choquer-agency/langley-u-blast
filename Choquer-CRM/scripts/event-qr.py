"""Generate labelled, scan-friendly salesperson QR assets. No image generation service."""
from pathlib import Path
import argparse, json, zipfile
import qrcode
import qrcode.image.svg

parser = argparse.ArgumentParser()
parser.add_argument("--preview-origin", default="http://10.50.0.200:5182")
args = parser.parse_args()
root = Path(__file__).resolve().parents[2]
output = root / "deliverables/mjbizcon"
people = {"amir": "Amir", "ellen": "Ellen", "anthony": "Anthony"}
manifest = {}
for kind, origin in [("production", "https://hygrozyme.com"), ("local-preview", args.preview_origin.rstrip("/"))]:
    folder = output / kind
    folder.mkdir(parents=True, exist_ok=True)
    manifest[kind] = {}
    for rep, name in people.items():
        url = f"{origin}/mjbizcon/?rep={rep}"
        qr = qrcode.QRCode(version=None, error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=24, border=4)
        qr.add_data(url)
        qr.make(fit=True)
        qr.make_image(fill_color="black", back_color="white").save(folder / f"mjbizcon-{rep}.png")
        qr.make_image(image_factory=qrcode.image.svg.SvgPathFillImage).save(folder / f"mjbizcon-{rep}.svg")
        manifest[kind][name] = url
(output / "urls.json").write_text(json.dumps(manifest, indent=2) + "\n")
readme = """MJBizCon contact QR codes — Hygrozyme

Production URLs (become usable when the event page and API are deployed):
Amir: https://hygrozyme.com/mjbizcon/?rep=amir
Ellen: https://hygrozyme.com/mjbizcon/?rep=ellen
Anthony: https://hygrozyme.com/mjbizcon/?rep=anthony

Give each person the file labelled with their name. All three open the same
contact form. The query parameter assigns the salesperson on the server.
Each saved lead has Event = MJBizCon and a timestamped internal note: MJBizCon.

PNG: high-resolution, black on white, with the required quiet border.
SVG: scalable for print. Preserve the white space around the code.
Scan a final printed/displayed copy before distributing.

These assets do not themselves deploy the landing page. Do not distribute
production codes until https://hygrozyme.com/mjbizcon/ has been deployed and tested.
Local-preview files are for review on the same Wi-Fi only.
"""
(output / "README.txt").write_text(readme)
with zipfile.ZipFile(output / "MJBizCon-salesperson-QR-codes.zip", "w", compression=zipfile.ZIP_DEFLATED) as bundle:
    for file in sorted((output / "production").iterdir()):
        bundle.write(file, file.name)
    bundle.write(output / "README.txt", "README.txt")
print(json.dumps(manifest, indent=2))
