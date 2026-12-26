"""Draw small, original eight-direction companion sprites and matching egg icons."""
import json
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

assets = Path(__file__).resolve().parents[1] / 'ro-survivors-frontend-2026-12-02/assets'
manifest_path = assets / 'manifest.json'
manifest = json.loads(manifest_path.read_text())
ink = '#342236'


def frame(kind, direction, tick, walking):
    image = Image.new('RGBA', (48, 44))
    pen = ImageDraw.Draw(image)
    angle = direction * math.pi / 4
    dx, dy = round(6 * math.sin(angle)), math.cos(angle)
    bob = (0, -2, 0, -1)[tick] if walking else (0, 0, -1, 0)[tick]
    step = (0, 2, 0, -2)[tick] if walking else 0
    x, y = 23, 24 + bob

    def oval(x, y, rx, ry, color, border=ink):
        pen.ellipse((x-rx, y-ry, x+rx, y+ry), fill=color, outline=border)

    def line(points, color, width=1):
        pen.line(points, fill=color, width=width, joint='curve')

    def shape(points, color):
        pen.polygon(points, fill=color, outline=ink)

    if kind == 'maya':
        for sign in [-1, 1]:
            for i in range(3):
                foot = 34 + i*2 + (step if i % 2 else -step)*sign
                leg = [(x+sign*6, y+i*2), (x+sign*(19-i*3), y-4+i*5), (x+sign*(21-i*3), foot)]
                line(leg, ink, 4)
                line(leg, '#df7546', 2)
        oval(x, y, 13, 12, '#982e42')
        oval(x-2, y-4, 9, 6, '#e25941', None)
        x += dx
        y += round(dy*3)
        oval(x, y, 11, 10, '#56213c')
        shape([(x-11,y-14),(x-5,y-10),(x,y-18),(x+5,y-10),(x+11,y-14),(x+8,y-5),(x-8,y-5)], '#ffb941')
        line([(x-7,y-7),(x+7,y-7)],'#fff99f',2)
        oval(x,y-10,2,3,'#eb4660')
        if dy >= -.1:
            for sign in [-1,1]:
                line([(x+sign*7,y-1),(x+sign*3,y+1)],'#fff39c',3)
                shape([(x+sign*8,y+4),(x+sign*4,y+5),(x+sign*3,y+11)],'#ffe2ac')
    elif kind == 'phreeoni':
        for sign in [-1,1]:
            oval(x+sign*10,35+sign*step,6,4,'#bb6844')
            oval(x+sign*16,y+4-sign*step,5,6,'#ffa45d')
        oval(x,y,17,14,'#cf7850')
        oval(x,y-3,16,11,'#ffb567',None)
        for i in [-1,0,1]:
            oval(x+i*8,y-8-abs(i)*2,2,2,'#ce7443',None)
        line([(x,y-11),(x+2,y-18),(x+4,y-19)],ink,3)
        oval(x+5,y-18,4,3,'#ffe185')
        if dy >= -.1:
            x+=dx
            oval(x,y+4,11,6,'#501f34')
            oval(x,y+7,6,2,'#f46776',None)
            for i in [-6,0,6]:
                shape([(x+i-2,y),(x+i+2,y),(x+i,y+4)],'#fff5cc')
            for sign in [-1,1]:
                oval(x+sign*7,y-5,3,3,'#fff0b1')
                oval(x+sign*7,y-5,1,2,ink)
    else:
        tail = [(x-7,y+9),(x-16,y+6),(x-20,y-4+step),(x-12,y),(x-6,y)]
        shape(tail,'#85d8f1')
        for sign in [-1,1]:
            oval(x+sign*6,35+step*sign,4,4,'#e8fbff')
        oval(x,y+4,10,9,'#5474b1')
        x+=dx
        y-=4
        for sign in [-1,1]:
            shape([(x+sign*12,y),(x+sign*12,y-15),(x+sign*2,y-8)],'#6bb9ee')
            shape([(x+sign*10,y-3),(x+sign*10,y-11),(x+sign*5,y-6)],'#4c5a9e')
        oval(x,y,13,11,'#74c3ef')
        if dy>=-.1:
            for sign in [-1,1]:
                shape([(x,y+2),(x+sign*15,y),(x+sign*10,y+8),(x,y+12)],'#e2fbff')
                oval(x+sign*6,y,2,3,'#2b3861')
                pen.point((x+sign*6,y-1),'white')
            oval(x,y+4,3,2,'#253056')
            shape([(x,y-9),(x+3,y-6),(x,y-2),(x-3,y-6)],'#edffff')
            oval(x,y+11,3,3,'#ffc35c')
    return ImageOps.mirror(image) if direction in (1,2,3) else image


for kind, number, title, color in [('maya',9149,'蟻后','#ef6542'),('phreeoni',9150,'皮里恩','#fbbe65'),('garm',9151,'卡崙寶寶','#79c9f6')]:
    key = kind + '_pet'
    atlas = Image.new('RGBA', (48*8,44*8))
    meta = {'image':key+'.png','frames':[],'actions':{}}
    for pose in ['idle','walk']:
        dirs = []
        for direction in range(8):
            indices = []
            for tick in range(4):
                i = len(meta['frames'])
                x, y = (i%8)*48, (i//8)*44
                atlas.paste(frame(kind,direction,tick,pose=='walk'), (x,y))
                meta['frames'].append([x,y,48,44,24,39])
                indices.append(i)
            dirs.append(indices)
        meta['actions'][pose]={'delay':160 if pose=='idle' else 85,'dirs':dirs,'sounds':{}}
    atlas.save(assets/'sprites'/meta['image'],optimize=True)
    path = 'sprites/'+key+'.json'
    manifest['sprites'][key]=path
    (assets/path).write_text(json.dumps(meta,separators=(',',':')))
    egg=Image.new('RGBA',(24,24))
    pen=ImageDraw.Draw(egg)
    pen.ellipse((3,1,20,22),fill=color,outline=ink)
    pen.ellipse((7,4,11,9),fill='#fffbea')
    pen.polygon([(5,13),(10,16),(14,12),(19,14),(18,18),(14,21),(9,21),(5,18)],fill='#ffedbc')
    egg.save(assets/'items'/f'{number}.png')
    manifest['items'][str(number)]={'name':title+'寵物蛋','slots':0,'icon':f'items/{number}.png','description':['結算後孵化為'+title+'。']}
manifest_path.write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
