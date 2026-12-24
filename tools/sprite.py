# puts the pictures of tools/thumbs.js into one file for the motif list
from PIL import Image
import re,os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
s=open(ROOT+'/index.html').read(); L=[m for m in re.findall(r"'([a-z0-9]+)'",re.search(r"const MOTIFS = \[(.*?)\]",s).group(1)) if m!='mix']
S=150;N=8;R=-(-len(L)//N);W=Image.new('RGB',(S*N,S*R),(0x16,0x1d,0x33))
for i,m in enumerate(L):
    if not os.path.exists(f'th_{m}.png'): print('missing',m); continue
    W.paste(Image.open(f'th_{m}.png').convert('RGB').resize((S,S),Image.LANCZOS),(i%N*S,i//N*S))
W.save(ROOT+'/icons/motifs.webp',quality=80,method=6);print(len(L),R,os.path.getsize(ROOT+'/icons/motifs.webp'))
