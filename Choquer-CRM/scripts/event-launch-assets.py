"""Create production QR-only assets and a phone-friendly download page."""
from pathlib import Path
from PIL import Image
import qrcode, base64, zipfile, shutil
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/"deliverables/mjbizcon/launch-downloads"
OUT.mkdir(parents=True,exist_ok=True)
logo=Image.open(ROOT/"Choquer-CRM/assets/client-logo.png").convert("RGBA")
for rep,name in {"amir":"Amir","ellen":"Ellen","anthony":"Anthony"}.items():
    url=f"https://hygrozyme.com/mjbizcon/?rep={rep}"
    qr=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H,box_size=24,border=4)
    qr.add_data(url);qr.make(fit=True)
    image=qr.make_image(fill_color="#244519",back_color="white").convert("RGB")
    side=image.width
    mark_w=round(side*.22);mark_h=round(mark_w*logo.height/logo.width)
    x,y=(side-mark_w)//2,(side-mark_h)//2
    from PIL import ImageDraw
    ImageDraw.Draw(image).rounded_rectangle((x-18,y-18,x+mark_w+18,y+mark_h+18),radius=12,fill="white")
    mark=logo.resize((mark_w,mark_h),Image.Resampling.LANCZOS)
    image.paste(mark,(x,y),mark)
    image.save(OUT/f"{name}-QR.png")
    matrix=qr.get_matrix();modules=len(matrix)
    paths="".join(f"M{col} {row}h1v1h-1z" for row,values in enumerate(matrix) for col,on in enumerate(values) if on)
    ratio=modules/side
    embedded=base64.b64encode((ROOT/"Choquer-CRM/assets/client-logo.png").read_bytes()).decode()
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{side}" height="{side}" viewBox="0 0 {modules} {modules}"><rect width="100%" height="100%" fill="white"/><path d="{paths}" fill="#244519"/><rect x="{(x-18)*ratio}" y="{(y-18)*ratio}" width="{(mark_w+36)*ratio}" height="{(mark_h+36)*ratio}" rx="{12*ratio}" fill="white"/><image x="{x*ratio}" y="{y*ratio}" width="{mark_w*ratio}" height="{mark_h*ratio}" href="data:image/png;base64,{embedded}"/></svg>'
    (OUT/f"{name}-QR.svg").write_text(svg)
    shutil.copyfile(ROOT/f"deliverables/mjbizcon/wallpapers/production/MJBizCon-{name}-lock-screen.jpeg",OUT/f"{name}-lock-screen.jpeg")
with zipfile.ZipFile(OUT/"Hygrozyme-MJBizCon-QR-and-lock-screens.zip","w",zipfile.ZIP_DEFLATED) as archive:
    for file in sorted(OUT.iterdir()):
        if file.suffix in [".png",".svg",".jpeg"]: archive.write(file,file.name)
cards=[]
for name in ["Amir","Ellen","Anthony"]:
    cards.append(f'<article><h2>{name}</h2><a href="{name}-lock-screen.jpeg"><img src="{name}-lock-screen.jpeg" alt="{name}’s Hygrozyme QR lock screen"></a><a class="primary" href="{name}-lock-screen.jpeg">Open {name}’s JPEG</a><div class="links"><a href="{name}-QR.png">QR only · PNG</a><a href="{name}-QR.svg">Print · SVG</a></div></article>')
html="""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Hygrozyme · MJBizCon QR codes</title><style>
*{box-sizing:border-box}body{margin:0;background:#f6f8f2;color:#244519;font:17px/1.5 system-ui,sans-serif}main{max-width:1100px;margin:auto;padding:40px 20px}h1{font-size:clamp(32px,5vw,48px);line-height:1.1;font-weight:500;letter-spacing:-.04em}h2{font-size:26px;font-weight:500}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}article{padding:20px;background:white;border:1px solid #dce9d0;border-radius:18px}article img{width:100%;height:auto;border-radius:10px;display:block}a{color:inherit}.primary{display:block;min-height:48px;border-radius:10px;text-align:center;padding:14px;background:#7ec354;text-decoration:none;margin-top:14px}.links{display:flex;justify-content:space-between;font-size:14px;margin-top:14px;gap:12px}.links a{padding:10px 0}p{max-width:740px;color:#607255}.zip{display:inline-block;padding:14px 0;margin-top:20px}a:focus-visible{outline:3px solid #015788;outline-offset:4px}@media(max-width:650px){.grid{grid-template-columns:1fr}article{max-width:400px;width:100%;margin:auto}main{padding:28px 18px}}
</style></head><body><main><h1>Your MJBizCon QR codes.</h1><p>Choose your name and save the JPEG to Photos. Set it as your lock screen with the whole white QR border visible. Each code opens the same form and assigns enquiries to the right salesperson.</p><div class="grid">"""+''.join(cards)+"""</div><a class="zip" href="Hygrozyme-MJBizCon-QR-and-lock-screens.zip">Download all QR codes and JPEG lock screens</a><p>After applying the wallpaper, scan it from another phone to check that the clock, widgets and wallpaper zoom leave the code clear.</p></main></body></html>"""
(OUT/"index.html").write_text(html)
print(OUT)
