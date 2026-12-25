import numpy as np,cv2,sys
fl=sys.argv[1];a=np.load(f'out/lm{fl}.npy').astype(np.float32)
print('mean',a[a.sum(2)>0].mean(),'p99',np.percentile(a,99),'cover',(a.sum(2)>0).mean())
g=a
d=cv2.fastNlMeansDenoisingColored if 0 else None
v=np.clip(a/2,0,1);s=np.where(v<=.0031308,12.92*v,1.055*np.power(np.maximum(v,1e-6),1/2.4)-.055)
u=(s*255+.5).astype(np.uint8)
u=cv2.fastNlMeansDenoisingColored(u,None,3,3,5,11)
cv2.imwrite(f'out/lm{fl}.png',u[:,:,::-1])
cv2.imwrite(f'out/lm{fl}.webp',u[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,90])
