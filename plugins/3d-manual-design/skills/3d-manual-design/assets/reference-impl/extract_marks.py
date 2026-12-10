# 컨테이너(N2J101-010)에서 각인 글자/눈금 면만 골라 메시로 추출
import sys, json, numpy as np
exec(open('/home/claude/scripts/find_marks.py').read().split("rows=[]")[0])
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.BRep import BRep_Tool
from OCP.TopAbs import TopAbs_REVERSED
R=np.load('/home/claude/conv/cont_faces.npy')
ids=set(int(r[0]) for r in R if abs(r[2])>40 and -170<r[3]<-100 and 50<r[4]<150 and r[1]<40 and abs(r[2])>61)
print('marks faces', len(ids))
BRepMesh_IncrementalMesh(shape, 0.05, False, 0.2, True)
V=[];F=[];n0=0
exp=TopExp_Explorer(shape, TopAbs_FACE); i=0
while exp.More():
    if i in ids:
        f=TopoDS.Face(exp.Current()); l=TopLoc_Location(); tri=BRep_Tool.Triangulation_s(f,l)
        if tri is not None:
            tr=l.Transformation()
            for k in range(1,tri.NbNodes()+1):
                p=tri.Node(k).Transformed(tr); V.append((p.X(),p.Y(),p.Z()))
            rev=f.Orientation()==TopAbs_REVERSED
            for k in range(1,tri.NbTriangles()+1):
                a,b,c=tri.Triangle(k).Get(); F.append((n0+a-1,n0+c-1,n0+b-1) if rev else (n0+a-1,n0+b-1,n0+c-1))
            n0=len(V)
    i+=1; exp.Next()
V=np.array(V); F=np.array(F)
np.save('/home/claude/conv/marks_V.npy',V); np.save('/home/claude/conv/marks_F.npy',F)
print(V.shape, F.shape, V.min(0).round(1), V.max(0).round(1))
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection
fig,ax=plt.subplots(figsize=(5,10)); ax.add_collection(PolyCollection(V[F][:,:,[1,2]][:,:,::1]*[-1,1], facecolors='k'))
ax.set_xlim(V[:,1].max()*-1-3, V[:,1].min()*-1+3); ax.set_ylim(V[:,2].min()-3,V[:,2].max()+3); ax.set_aspect('equal'); plt.savefig('/tmp/glyphs.png',dpi=90)
