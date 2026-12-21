"""Offline vector basemap. Each road is an actual server edge."""
import random,math
def render(root,data,water,buildings):
    rng=random.Random(42)
    edges=data['edges']
    svg=['<svg xmlns="http://www.w3.org/2000/svg" width="787" height="555" viewBox="0 0 787 555">','<rect width="787" height="555" fill="#e7efe9"/>']
    add=svg.append
    def polygon(points,color):
        pts=' '.join(f'{x},{y}' for x,y in points)
        add(f'<polygon points="{pts}" fill="{color}"/>')
    polygon([(97,2),(548,4),(750,31),(767,296),(628,540),(476,552),(149,297),(43,106)],'#cadfbe')
    for poly in water:polygon(poly,'#82cbd8')
    def clear(x,y,r):
        for (u,v),(w,z) in edges:
            dx,dy=w-u,z-v
            t=max(0,min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy)))
            if math.hypot(x-u-t*dx,y-v-t*dy)<r+7:return False
        return True
    def rect(x,y,w,h,c,r=1):
        add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}"/>')
    for name,x,y,w,h in buildings:
        for a in range(x-w//2,x+w//2,18):
            for b in range(y-h//2,y+h//2,14):
                if clear(a,b,10):
                    rect(a-6,b-2,15,10,'#93ad9d')
                    rect(a-7,b-4,15,9,'#fffaf0')
                    rect(a-5,b-3,11,6,'#d9d5ca')
    for _ in range(1100):
        x,y=rng.randrange(787),rng.randrange(555)
        if not clear(x,y,4) or (260<x<450 and 235<y<390) or (455<x<550 and y>410):continue
        if any(abs(x-u)<w/2+9 and abs(y-v)<h/2+9 for _,u,v,w,h in buildings):continue
        color=rng.choice(['#94c39b','#b2d3a7','#88b899'])
        add(f'<circle cx="{x}" cy="{y}" r="{rng.randint(1,4)}" fill="{color}"/>')
    d=' '.join(f'M{x} {y}L{u} {v}' for (x,y),(u,v) in edges)
    for width,color in [(14,'#b1bfb5'),(12,'#fcfdf8'),(9,'#87989b')]:
        add(f'<path d="{d}" stroke="{color}" stroke-width="{width}" stroke-linecap="round"/>')
    add(f'<path d="{d}" stroke="#fff8d7" stroke-width="0.95" stroke-dasharray="4 4"/>')
    add('</svg>')
    (root/'web/jiading.svg').write_text('\n'.join(svg))
