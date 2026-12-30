from PIL import Image, ImageDraw, ImageFont
import json, base64, random, zlib
from datetime import date
from pathlib import Path
from functools import lru_cache

data=json.loads(Path('portrait-data.json').read_text())
days=data['days']
weeks=data['weeks'][-12:]
def stamp(day):
 return date.fromisoformat(day['date']).strftime('%d %b %Y').upper()
W,H=1060,720
bg='#090e15';green='#56efa2';white='#edf5ff';dim='#93a8bb'
@lru_cache(None)
def font(n,b=False):return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if b else '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',n)
base=Image.new('RGB',(W,H),bg); d=ImageDraw.Draw(base)
def txt(x,y,t,n,c=white,b=False):d.text((x,y),t,font=font(n,b),fill=c,anchor='lt')
txt(30,25,'MD Emran Khondakar',32,white,True);txt(815,33,'@mek-khondakar',24,green)
cells=set()
for i,week in enumerate(data['calendar']):
 for day in week['contributionDays']:
  j=day['weekday']
  cells.add((i,j))
  x=28+i*19;y=84+j*19
  c='#243551' if not day['contributionCount'] else 'active'
  d.rounded_rectangle((x,y,x+15,y+15),3,'#18232d' if c=='#243551' else '#41d77a')
txt(29,233,'CONTRIBUTIONS',16,dim);txt(768,233,stamp(days[0])+' — '+stamp(days[-1]),17,dim)
d.line((30,269,1030,269),'#263443')
d.line((510,300,510,684),'#263443')
# A fixed 112 x 67 luminance map of the approved ASCII portrait.
values=zlib.decompress(base64.b64decode(Path('profile/portrait-map.txt').read_text()))
assert len(values)==112*67
portrait=Image.new('RGB',(452,410),bg);q=ImageDraw.Draw(portrait);random.seed(4)
for idx,k in enumerate(values):
 if not k: continue
 j,i=divmod(idx,112)
 symbol=random.choice(['.::','/+=','r7x','AEX','8MK','@#%'][int(k/44)])
 q.text((i*4,j*6),symbol,font=font(7),anchor='lt',fill=(int(k*.89),int(k),int(k)))
stats=data['stats']
for i,(key,val) in enumerate(stats):
 x=548+i%2*253;y=302+i//2*91
 txt(x,y,key,19,dim)
 d.line((x,y+75,x+222,y+75),'#21303b')
txt(548,580,'Weekly contributions',19,white,True);txt(888,583,'12 WEEKS',16,dim)
frames=[]
for f in range(120):
 im=base.copy();d=ImageDraw.Draw(im)
 p=min(1,f/55);h=int(405*(p*p*(3-2*p)))
 im.paste(portrait.crop((0,0,452,h)),(48,288))
 if 0<h<400:
  for i in range(112):
   j=min(66,h//6)
   if values[j*112+i]:txt(48+i*4,288+h+random.randrange(-7,9),random.choice('01+#'),7,green)
  d.line((75,288+h,448,288+h),'#246454')
 for i,(key,val) in enumerate(stats):
  n=round(val*(1-(1-min(1,f/44))**3))
  txt(548+i%2*253,330+i//2*91,str(n)+((' day' if n==1 else ' days') if i>=4 else ''),33,green if i in (0,2,4) else white,True)
 for i,n in enumerate(weeks):
  x=548+i*40;y=679-int(65*n/max(1,max(weeks))*min(1,max(0,(f-i*2)/25)))
  d.rounded_rectangle((x,y-2,x+26,680),2,green if n else '#384853')
 for j in range(7):
  for i in range(len(data["calendar"])):
   delta=(f*.7-i-j*.45)
   if 0<delta<13 and (i,j) in cells and base.getpixel((34+i*19,90+j*19))[1]<100:
    x=28+i*19;y=84+j*19;t=(1-delta/13)**2
    d.rounded_rectangle((x,y,x+15,y+15),3,(int(24+62*t),int(35+200*t),int(45+90*t)))
 if f>106: im=Image.blend(im,base,(f-106)/14)

 frames.append(im.quantize(128,method=2))
frames=frames[102:]+frames[:102]
frames[0].save('profile/portrait.gif',save_all=True,append_images=frames[1:],duration=80,loop=0,optimize=True)

with Image.open('profile/portrait.gif') as gif:
 assert gif.n_frames>55 and gif.info['loop']==0
 gif.seek(gif.n_frames-1)
 gif.load()
print(stats)
