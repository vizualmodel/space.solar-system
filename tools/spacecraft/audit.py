"""Unattended, isolated source audit. Blender --background --factory-startup --python-exit-code 1 --python audit.py -- CACHE OUT"""
import bpy, sys, json, math, os
from pathlib import Path
from mathutils import Vector
cache, out = map(Path, sys.argv[sys.argv.index('--')+1:])
out.mkdir(parents=True, exist_ok=True)
reports=[]
for craft in ['jwst-a','jwst-b','roman-a','roman-b']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(cache/(craft+'.glb')))
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    points=[o.matrix_world@Vector(v) for o in meshes for v in o.bound_box]
    lo=Vector(tuple(min(v[i] for v in points) for i in range(3)))
    hi=Vector(tuple(max(v[i] for v in points) for i in range(3)))
    objects=[]
    for o in meshes:
        o.data.calc_loop_triangles()
        objects.append(dict(name=o.name,mesh=o.data.name,parent=o.parent.name if o.parent else None,vertices=len(o.data.vertices),triangles=len(o.data.loop_triangles),materials=[m.name if m else None for m in o.data.materials],uvs=[u.name for u in o.data.uv_layers],bounds=[list(o.matrix_world@Vector(v)) for v in o.bound_box],negativeScale=o.matrix_world.determinant()<0))
    report=dict(id=craft,bounds=[list(lo),list(hi)],dimensions=list(hi-lo),objects=objects,triangles=sum(o['triangles'] for o in objects),uniqueTriangles=sum(len(m.loop_triangles) for m in {o.data for o in meshes}),materials=[dict(name=m.name,color=list(m.diffuse_color),nodes=[n.type for n in m.node_tree.nodes] if m.use_nodes else []) for m in bpy.data.materials],images=[dict(name=i.name,size=list(i.size),path=i.filepath,missing=not i.has_data) for i in bpy.data.images])
    reports.append(report)
    (out/(craft+'-audit.json')).write_text(json.dumps(report,indent=2))
    # identical normalized diagnostic stage, no source alterations.
    center=(lo+hi)*.5
    radius=(hi-lo).length*.5
    scene=bpy.context.scene
    scene.render.engine='CYCLES'; scene.cycles.samples=12
    scene.render.resolution_x=800; scene.render.resolution_y=800; scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('Audit neutral world'); scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.24,.27,.32,1)
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.65
    scene.view_settings.view_transform='AgX'
    for name,offset,power,size in [('key',(1,-2,3),35,2),('fill',(-2,-1,1),15,3),('rim',(1,2,2),45,2)]:
        data=bpy.data.lights.new(name,'AREA'); data.energy=power*radius*radius; data.shape='DISK';data.size=size*radius
        o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.location=center+Vector(offset)*radius;o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler()
    camera=bpy.data.objects.new('audit-camera',bpy.data.cameras.new('audit-camera'));scene.collection.objects.link(camera);scene.camera=camera;camera.data.type='ORTHO';camera.data.ortho_scale=2.2*radius;camera.data.clip_end=1000*radius
    for name,direction in [('front',(0,-1,0)),('side',(1,0,0)),('rear',(0,1,0)),('three-quarter',(1,-1,.7))]:
        camera.location=center+Vector(direction).normalized()*radius*4
        camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(out/(craft+'-'+name+'.png'));bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(craft+'-audit.blend')))
(out/'summary.json').write_text(json.dumps([{k:r[k] for k in ['id','bounds','dimensions','triangles','uniqueTriangles','images']} for r in reports],indent=2))
