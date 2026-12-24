"""Real landscapes for the motifs "Famous mountains" and "Canyons & craters" (models/*.dem).

Heights: Terrain Tiles on AWS (open data, elevation-tiles-prod). Usage: python3 tools/heights.py (needs numpy, pillow; writes to dem/ and models/)
File: uint32 points per side, uint32 places, then per place float32 lowest, float32 highest, float32 most frequent height (metres), uint16[n*n] rows from north to south
"""
import math,subprocess,io,struct,sys,os
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
P={'matterhorn':(45.9750,7.6560,8.5),'fuji':(35.3620,138.7300,26),'everest':(27.9750,86.9150,17),'canyon':(36.0950,-112.1050,15),'meteor':(35.0275,-111.0227,1.75),'crater':(42.9400,-122.1080,13)}
os.makedirs('dem',exist_ok=True); ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); N=145; ALL={}
def tile(a):
    z,x,y=a; f=f'dem/{z}_{x}_{y}.png'
    if not os.path.exists(f): subprocess.run(['curl','-sf','-m','40','-o',f,f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],check=True)
    q=np.asarray(Image.open(f).convert('RGB')).astype(float); return q[...,0]*256+q[...,1]+q[...,2]/256-32768
for k,(lat,lon,km) in P.items():
    z=min(15,int(math.log2(N*1.3*40075*math.cos(math.radians(lat))/km/256))); n=2**z*256
    mpp=40075.017*math.cos(math.radians(lat))/n; w=km/mpp
    cx=(lon+180)/360*n; cy=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
    x0,y0=cx-w/2,cy-w/2; tx=range(int(x0//256),int((x0+w)//256)+1); ty=range(int(y0//256),int((y0+w)//256)+1)
    with ThreadPoolExecutor(4) as ex: T=list(ex.map(tile,[(z,x,y) for y in ty for x in tx]))
    M=np.block([[T[j*len(tx)+i] for i in range(len(tx))] for j in range(len(ty))])
    u=np.linspace(0,w,N); X=np.clip(x0-tx[0]*256+u,0,M.shape[1]-1.01); Y=np.clip(y0-ty[0]*256+u,0,M.shape[0]-1.01)
    i=X.astype(int); j=Y.astype(int); a=(X-i)[None,:]; b=(Y-j)[:,None]
    H=M[np.ix_(j,i)]*(1-a)*(1-b)+M[np.ix_(j,i+1)]*a*(1-b)+M[np.ix_(j+1,i)]*(1-a)*b+M[np.ix_(j+1,i+1)]*a*b
    lo,hi=H.min(),H.max(); print(k,'zoom',z,'tiles',len(T),'heights %.0f..%.0f m'%(lo,hi)); np.save(f'dem/{k}.npy',H)
    v,c=np.unique(np.round(H),return_counts=True); ALL[k]=struct.pack('<fff',lo,hi,v[c.argmax()])+np.round((H-lo)/(hi-lo)*65535).astype('<u2').tobytes(); print('   most frequent',v[c.argmax()],c.max())
for name,ks in {'mountains':['matterhorn','everest','fuji'],'canyons':['crater','meteor','canyon']}.items():
    open(f'{ROOT}/models/{name}.dem','wb').write(struct.pack('<II',N,3)+b''.join(ALL[k]+(b'\0\0' if N%2 else b'') for k in ks))
