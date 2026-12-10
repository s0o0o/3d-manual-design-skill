import sys, json, numpy as np
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.XCAFDoc import XCAFDoc_DocumentTool, XCAFDoc_ColorType, XCAFDoc_ColorTool
from OCP.TDF import TDF_Label
from OCP.OCP.collections import Sequence_TDF_Label as TDF_LabelSequence
from OCP.TDataStd import TDataStd_Name
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED
from OCP.BRep import BRep_Tool
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS
from OCP.Quantity import Quantity_Color
from OCP.IFSelect import IFSelect_RetDone
from OCP.BRepLib import BRepLib_ToolTriangulatedShape
LIN, ANG = (float(sys.argv[3]) if len(sys.argv)>3 else 0.4), (float(sys.argv[4]) if len(sys.argv)>4 else 0.35)
import trimesh

src, out = sys.argv[1], sys.argv[2]
doc = TDocStd_Document(TCollection_ExtendedString("XmlOcaf"))
r = STEPCAFControl_Reader(); r.SetColorMode(True); r.SetNameMode(True)
assert r.ReadFile(src) == IFSelect_RetDone
r.Transfer(doc)
st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
ct = XCAFDoc_DocumentTool.ColorTool_s(doc.Main())

def name(lab):
    n = TDataStd_Name()
    if lab.FindAttribute(TDataStd_Name.GetID_s(), n): return n.Get().ToExtString()
    return ""
def color(lab, shape=None):
    c = Quantity_Color()
    try: shape = st.GetShape_s(lab)
    except Exception: return None
    for t in (XCAFDoc_ColorType.XCAFDoc_ColorSurf, XCAFDoc_ColorType.XCAFDoc_ColorGen):
        if ct.GetColor(shape, t, c): return (c.Red(), c.Green(), c.Blue())
    return None

scene = trimesh.Scene()
info = []
idx = [0]
def mesh_shape(shape, path, col, loc):
    BRepMesh_IncrementalMesh(shape, LIN, False, ANG, True)
    groups = {}
    exp = TopExp_Explorer(shape, TopAbs_FACE)
    while exp.More():
        f = TopoDS.Face(exp.Current())
        fc = None
        c = Quantity_Color()
        for t in (XCAFDoc_ColorType.XCAFDoc_ColorSurf, XCAFDoc_ColorType.XCAFDoc_ColorGen):
            if ct.GetColor(f, t, c): fc=(c.Red(),c.Green(),c.Blue()); break
        fc = fc or col or (0.7,0.7,0.7)
        l = TopLoc_Location()
        tri = BRep_Tool.Triangulation_s(f, l)
        if tri is not None:
            tr = l.Transformation()
            n = tri.NbNodes()
            v = np.empty((n,3)); nv = np.empty((n,3))
            BRepLib_ToolTriangulatedShape.ComputeNormals_s(f, tri)   # CAD 곡면의 정확한 법선
            sg = -1.0 if f.Orientation()==TopAbs_REVERSED else 1.0
            for i in range(1,n+1):
                p = tri.Node(i).Transformed(tr); v[i-1]=(p.X(),p.Y(),p.Z())
                d = tri.Normal(i).Transformed(tr); nv[i-1]=(d.X()*sg,d.Y()*sg,d.Z()*sg)
            m = tri.NbTriangles(); F = np.empty((m,3),dtype=np.int64)
            rev = f.Orientation()==TopAbs_REVERSED
            for i in range(1,m+1):
                a,b,cc = tri.Triangle(i).Get()
                F[i-1] = (a-1,cc-1,b-1) if rev else (a-1,b-1,cc-1)
            g = groups.setdefault(fc, [[],[],0,[]])
            g[0].append(v); g[1].append(F+g[2]); g[2]+=n; g[3].append(nv)
        exp.Next()
    for fc,(vs,fs,_,ns) in groups.items():
        V=np.vstack(vs); Fa=np.vstack(fs)
        tm = trimesh.Trimesh(V, Fa, vertex_normals=np.vstack(ns), process=False)
        rgba = [int(x*255) for x in fc]+[255]
        tm.visual = trimesh.visual.ColorVisuals(tm, face_colors=np.tile(rgba,(len(Fa),1)))
        nm = f"p{idx[0]:03d}"; idx[0]+=1
        T = np.eye(4)
        tr = loc.Transformation()
        for i in range(3):
            for j in range(4): T[i,j]=tr.Value(i+1,j+1)
        scene.add_geometry(tm, node_name=nm, geom_name=nm, transform=T)
        info.append({"node":nm,"path":path,"color":fc,"tris":len(Fa)})

def walk(lab, path, loc, col):
    from OCP.TopLoc import TopLoc_Location
    if st.IsReference_s(lab):
        ref = TDF_Label(); st.GetReferredShape_s(lab, ref)
        l2 = loc.Multiplied(st.GetLocation_s(lab))
        c = color(lab) or col
        walk(ref, path+[name(lab) or name(ref)], l2, c)
        return
    c = color(lab) or col
    if st.IsAssembly_s(lab):
        ch = TDF_LabelSequence(); st.GetComponents_s(lab, ch)
        for i in range(1, ch.Length()+1): walk(ch.Value(i), path, loc, c)
    else:
        shape = st.GetShape_s(lab)
        mesh_shape(shape, path, c, loc)

roots = TDF_LabelSequence(); st.GetFreeShapes(roots)
for i in range(1, roots.Length()+1):
    walk(roots.Value(i), [name(roots.Value(i))], TopLoc_Location(), None)
scene.export(out)
json.dump(info, open(out+".json","w"), indent=1)
print("parts", len(info), "tris", sum(i['tris'] for i in info))
