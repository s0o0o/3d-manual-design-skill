import sys, json, numpy as np
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.XCAFDoc import XCAFDoc_DocumentTool
from OCP.TDF import TDF_Label
from OCP.OCP.collections import Sequence_TDF_Label as Seq
from OCP.TDataStd import TDataStd_Name
from OCP.TopLoc import TopLoc_Location
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE
from OCP.TopoDS import TopoDS
from OCP.GProp import GProp_GProps
from OCP.BRepGProp import BRepGProp
from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
from OCP.BRepAdaptor import BRepAdaptor_Surface
from OCP.BRepTools import BRepTools
from OCP.BRep import BRep_Builder
from OCP.TopoDS import TopoDS_Compound
doc = TDocStd_Document(TCollection_ExtendedString("XmlOcaf"))
r = STEPCAFControl_Reader(); r.SetNameMode(True); r.ReadFile(sys.argv[1]); r.Transfer(doc)
st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
def name(l):
    n=TDataStd_Name()
    return n.Get().ToExtString() if l.FindAttribute(TDataStd_Name.GetID_s(), n) else ''
found=[]
def walk(l, loc, path):
    if st.IsReference_s(l):
        ref=TDF_Label(); st.GetReferredShape_s(l, ref)
        walk(ref, loc.Multiplied(st.GetLocation_s(l)), path+[name(l) or name(ref)]); return
    if st.IsAssembly_s(l):
        ch=Seq(); st.GetComponents_s(l, ch)
        for i in range(1, ch.Length()+1): walk(ch.Value(i), loc, path)
    else:
        if any(p.startswith('N2J101-010') for p in path): found.append((st.GetShape_s(l), loc, path))
roots=Seq(); st.GetFreeShapes(roots)
for i in range(1, roots.Length()+1): walk(roots.Value(i), TopLoc_Location(), [name(roots.Value(i))])
print('container shapes', len(found), [f[2] for f in found])
shape, loc, path = found[0]
shape = shape.Moved(loc)
rows=[]
exp=TopExp_Explorer(shape, TopAbs_FACE); i=0
while exp.More():
    f=TopoDS.Face(exp.Current())
    g=GProp_GProps(); BRepGProp.SurfaceProperties_s(f, g); a=g.Mass(); c=g.CentreOfMass()
    b=Bnd_Box(); BRepBndLib.Add_s(f, b); p0=b.CornerMin(); p1=b.CornerMax(); x0,y0,z0,x1,y1,z1=p0.X(),p0.Y(),p0.Z(),p1.X(),p1.Y(),p1.Z()
    t=BRepAdaptor_Surface(f).GetType()
    rows.append([i,a,c.X(),c.Y(),c.Z(),x1-x0,y1-y0,z1-z0,int(t)]); i+=1
    exp.Next()
R=np.array(rows)
print('faces', len(R))
np.save('/home/claude/conv/cont_faces.npy', R)
# 작은 면 분포
small=R[R[:,1]<40]
print('small faces <40mm2', len(small))
import collections
cl=collections.Counter((round(r[2]/10)*10, round(r[3]/10)*10, round(r[4]/10)*10) for r in small)
for k,v in cl.most_common(30): print(k,v)
