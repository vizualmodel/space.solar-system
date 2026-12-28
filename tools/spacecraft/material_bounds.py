import bpy,json,sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=sys.argv[sys.argv.index('--')+1])
rows=[]
for o in bpy.context.scene.objects:
    if o.type!='MESH':continue
    for i,mat in enumerate(o.data.materials):
        indices={v for p in o.data.polygons if p.material_index==i for v in p.vertices}
        if not indices:continue
        points=[o.matrix_world@o.data.vertices[v].co for v in indices]
        lo=[min(v[j] for v in points) for j in range(3)];hi=[max(v[j] for v in points) for j in range(3)]
        rows.append(dict(material=mat.name,faces=sum(p.material_index==i for p in o.data.polygons),min=lo,max=hi))
open(sys.argv[sys.argv.index('--')+2],'w').write(json.dumps(rows,indent=2))
