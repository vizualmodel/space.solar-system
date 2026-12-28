"""Reimport all runtime GLBs, verify metres/axes/anchors, compare silhouettes in six directions.
Blender --background --factory-startup --python-exit-code 1 --python reimport_verify.py -- PUBLIC_MODELS OUT
"""
import bpy,sys,json,math
import numpy as np
from pathlib import Path
from mathutils import Vector
root,out=map(Path,sys.argv[sys.argv.index('--')+1:]);out.mkdir(parents=True,exist_ok=True)
reports=[]
for craft in ['jwst','roman']:
    manifest=json.loads((root/craft/'manifest.json').read_text());sphere=manifest['bounds']['sphere'];c=sphere['center'];center=Vector((c[0],-c[2],c[1]));radius=sphere['radius']
    masks={}
    for level in range(3):
        bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(root/craft/f'{craft}-lod{level}.glb'))
        scene=bpy.context.scene;meshes=[o for o in scene.objects if o.type=='MESH'];scene.view_layers[0].update()
        points=[o.matrix_world@Vector(v) for o in meshes for v in o.bound_box]
        dims=[max(v[i] for v in points)-min(v[i] for v in points) for i in [0,2,1]]
        assert all(math.isfinite(x) for v in points for x in v)
        assert all(o.matrix_world.determinant()>0 for o in meshes)
        for name,value in manifest['anchors'].items():
            obj=bpy.data.objects.get(name);assert obj is not None, (craft,level,name)
            pos=obj.matrix_world.translation;actual=[pos.x,pos.z,-pos.y];assert max(abs(actual[i]-value[i]) for i in range(3))<1e-5,(craft,level,name,actual,value)
        if level==0:assert max(abs(dims[i]-manifest['bounds']['dimensions'][i]) for i in range(3))<.001,(craft,dims)
        scene.render.engine='BLENDER_WORKBENCH';scene.display.shading.light='FLAT';scene.display.shading.color_type='SINGLE';scene.display.shading.single_color=(1,1,1);scene.display.shading.show_shadows=False;scene.display.shading.show_cavity=False;scene.display.shading.show_specular_highlight=False;scene.render.film_transparent=True
        scene.view_settings.view_transform='Standard';scene.render.resolution_percentage=100
        camera=bpy.data.objects.new('Silhouette camera',bpy.data.cameras.new('Silhouette camera'));scene.collection.objects.link(camera);scene.camera=camera;camera.data.type='ORTHO';camera.data.clip_end=1000
        for transition,size in [(1,500),(2,150)]:
            if level not in [0,transition]:continue
            resolution=size+40;scene.render.resolution_x=resolution;scene.render.resolution_y=resolution;camera.data.ortho_scale=2*radius*resolution/size
            for name,d in [('front',(0,0,1)),('rear',(0,0,-1)),('left',(-1,0,0)),('right',(1,0,0)),('warm',(0,1,0)),('cold',(0,-1,0))]:
                direction=Vector((d[0],-d[2],d[1]));camera.location=center+direction*radius*3;camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler()
                filename=out/f'{craft}-lod{level}-at{size}-{name}.png';scene.render.filepath=str(filename);bpy.ops.render.render(write_still=True)
                # Render Result's pixels can be empty in background mode; read the saved PNG.
                im=bpy.data.images.load(str(filename),check_existing=False);pixels=np.array(im.pixels[:],dtype=np.float32).reshape(resolution,resolution,4);mask=pixels[:,:,3]>.5;bpy.data.images.remove(im)
                key=(transition,name)
                if level==0:masks[key]=mask
                else:
                    ref=masks[key];union=np.count_nonzero(ref|mask);changed=np.count_nonzero(ref^mask)
                    reports.append(dict(craft=craft,level=level,transitionPixels=size,direction=name,silhouetteIoU=float(np.count_nonzero(ref&mask)/max(1,union)),changedPixels=int(changed),changedFraction=float(changed/max(1,union))))
        for im in bpy.data.images:
            if im.type=='IMAGE' and im.has_data:assert max(im.size)<=4096
(out/'silhouette-report.json').write_text(json.dumps(reports,indent=2));print(json.dumps(reports,indent=2))
