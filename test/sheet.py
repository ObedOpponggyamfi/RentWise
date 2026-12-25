import sys; from PIL import Image
o=sys.argv[1]; ims=[Image.open(f).convert('RGB') for f in sys.argv[2:]]; H=max(i.height for i in ims); w=Image.new('RGB',(sum(i.width+12 for i in ims),H),'#888'); x=0
for i in ims: w.paste(i,(x,0)); x+=i.width+12
w.save(o)
