# 각인 글자 속 섬(B·O·A·D·R 안쪽) 판정 (3d-staging M10)
# 사용: planes = base_planes(shape)  # 바탕 큰 평면들
#       if is_counter(face, planes): key = 'plate' (바탕)  else: key = 'marks'
import numpy as np
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE
from OCP.TopoDS import TopoDS
from OCP.BRepAdaptor import BRepAdaptor_Surface
from OCP.GeomAbs import GeomAbs_Plane
from OCP.BRepGProp import BRepGProp
from OCP.GProp import GProp_GProps

def _plane(f):
    pl = BRepAdaptor_Surface(f).Plane(); d = pl.Axis().Direction(); o = pl.Location()
    n = np.array([d.X(), d.Y(), d.Z()]); return n, float(n @ np.array([o.X(), o.Y(), o.Z()]))

def base_planes(shape, min_area=1000.0):
    """바탕(판 윗면 등) 큰 평면의 (법선, 거리) 목록. min_area는 mm² — 글자 면보다 확실히 큰 값."""
    out = []; e = TopExp_Explorer(shape, TopAbs_FACE)
    while e.More():
        f = TopoDS.Face(e.Current()); e.Next()
        if BRepAdaptor_Surface(f).GetType() != GeomAbs_Plane: continue
        g = GProp_GProps(); BRepGProp.SurfaceProperties_s(f, g)
        if g.Mass() >= min_area: out.append(_plane(f))
    return out

def is_counter(f, planes, tol=0.005):
    """작은 평면이 바탕 평면과 같은 평면이면 True (글자 속 섬 → 바탕 색)."""
    if BRepAdaptor_Surface(f).GetType() != GeomAbs_Plane: return False
    n, off = _plane(f)
    for n0, off0 in planes:
        dt = float(n @ n0)
        if abs(dt) > 0.9999 and abs(off * np.sign(dt) - off0) < tol: return True
    return False
