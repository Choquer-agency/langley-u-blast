"""Branded JPEG lock screens with machine-readable QR codes (no AI raster generation)."""
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw, ImageFont
import qrcode, zipfile

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "deliverables/mjbizcon/wallpapers"
PEOPLE = {"amir": "Amir", "ellen": "Ellen", "anthony": "Anthony"}
ORIGINS = {
    "production": "https://hygrozyme.com",
    "hosted-preview": "https://hygrozyme-hlgz4fnmn-choquer-agency.vercel.app",
}
W, H = 1290, 2796
BG, INK, GREEN, LINE = "#f6f8f2", "#244519", "#7ec354", "#dce9d0"
def font(size, medium=False):
    try:
        from fontTools.ttLib import TTFont
        source = ROOT / ("Choquer-CRM/assets/site-fonts/aeonik-medium.woff" if medium else "Choquer-CRM/assets/site-fonts/aeonik.woff")
        data = BytesIO()
        face = TTFont(source)
        face.flavor = None
        face.save(data)
        data.seek(0)
        return ImageFont.truetype(data, size)
    except ImportError:
        return ImageFont.truetype(str(ROOT / "Choquer-CRM/assets/fonts/neue-montreal-book.otf"), size)
def center_text(draw, y, text, size, color=INK, medium=False):
    draw.text((W//2,y),text,font=font(size,medium),anchor="mt",fill=color)
for kind, origin in ORIGINS.items():
    folder=OUT/kind
    folder.mkdir(parents=True,exist_ok=True)
    for rep,name in PEOPLE.items():
        page=Image.new("RGB",(W,H),BG)
        draw=ImageDraw.Draw(page)
        # Wide, quiet sweeping lines echo the public website; none enter the QR's white border.
        for inset in [0,145,290,435]:
            draw.ellipse((-1680-inset,420-inset,1760+inset,3970+inset),outline=LINE,width=3)
        for shift in [0,105,210]:
            draw.line([(960+shift,0),(1330+shift,H)],fill=LINE,width=2)
        logo=Image.open(ROOT/"Choquer-CRM/assets/client-logo.png").convert("RGBA")
        main_logo=logo.resize((470,121),Image.Resampling.LANCZOS)
        page.paste(main_logo,((W-470)//2,660),main_logo)
        center_text(draw,840,"Let’s stay in touch.",66)
        center_text(draw,930,"Scan to leave your details.",36,"#607255")
        code=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H,box_size=1,border=4)
        code.add_data(f"{origin}/mjbizcon/?rep={rep}")
        code.make(fit=True)
        modules=len(code.get_matrix())
        box=1000//modules
        qr=code.make_image(fill_color=INK,back_color="white").convert("RGB")
        side=modules*box
        qr=qr.resize((side,side),Image.Resampling.NEAREST)
        x,y=(W-side)//2,1080
        draw.rounded_rectangle((x-26,y-26,x+side+26,y+side+26),radius=34,fill="white",outline="#e2e9dc",width=2)
        page.paste(qr,(x,y))
        # A small white-backed wordmark leaves ample QR redundancy at correction level H.
        mark_width=220
        mark_height=round(mark_width*logo.height/logo.width)
        mx,my=W//2-mark_width//2,y+side//2-mark_height//2
        draw.rounded_rectangle((mx-18,my-18,mx+mark_width+18,my+mark_height+18),radius=12,fill="white")
        mark=logo.resize((mark_width,mark_height),Image.Resampling.LANCZOS)
        page.paste(mark,(mx,my),mark)
        center_text(draw,y+side+95,name,44,INK,True)
        center_text(draw,y+side+157,"MJBizCon",29,"#607255")
        # Preserve the bottom region for the OS camera / flashlight buttons and swipe bar.
        page.save(folder/f"MJBizCon-{name}-lock-screen.jpeg","JPEG",quality=97,subsampling=0,optimize=True,dpi=(300,300))
    readme=folder/"README.txt"
    readme.write_text(f"""Hygrozyme MJBizCon lock-screen JPEGs
Size: {W} × {H} pixels. QR: dark green, high error correction, centered Hygrozyme logo.
Give each salesperson the file with their name.

Destinations:
"""+"\n".join(f"{name}: {origin}/mjbizcon/?rep={rep}" for rep,name in PEOPLE.items())+"""

Keep the full QR and its white border visible when setting the wallpaper.
Avoid wallpaper zoom, depth effects, widgets or clock overlays on the code.
Test by scanning the wallpaper from another phone after applying it.

"""+("Production files require the event page to be published to hygrozyme.com first.\n" if kind=="production" else "Preview only. Submissions are separate from live CRM data, and notification emails are disabled.\n"))
    with zipfile.ZipFile(OUT/f"MJBizCon-{kind}-JPEG-lock-screens.zip","w",zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(folder.iterdir()): archive.write(path,path.name)
print(OUT)
