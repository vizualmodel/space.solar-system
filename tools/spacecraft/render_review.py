"""Local review stage only. Never exported. CLI: ... --python render_review.py -- MASTER OUTPUT_PREFIX"""
import bpy, sys, math
from pathlib import Path
from mathutils import Vector

def render_review(master, prefix, samples=24):
    bpy.ops.wm.open_mainfile(filepath=str(master),load_ui=False)
    window=bpy.context.window_manager.windows[0]
    source=window.scene
    stage=bpy.data.scenes.new('Disposable inspection stage')
    window.scene=stage
    for o in source.objects:
        if o.type=='MESH':
            c=o.copy();c.parent=None;c.matrix_world=o.matrix_world.copy();stage.collection.objects.link(c)
    points=[o.matrix_world@Vector(v) for o in stage.objects for v in o.bound_box]
    lo=Vector([min(v[i] for v in points) for i in range(3)]);hi=Vector([max(v[i] for v in points) for i in range(3)]);center=(lo+hi)*.5;radius=(hi-lo).length*.5
    stage.render.engine='CYCLES';stage.cycles.samples=samples
    stage.render.resolution_x=1200;stage.render.resolution_y=1000;stage.render.resolution_percentage=100
    stage.world=bpy.data.worlds.new('Neutral artificial inspection');stage.world.use_nodes=True
    stage.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.24,.27,.32,1);stage.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.5
    stage.view_settings.view_transform='AgX';stage.render.film_transparent=True
    for name,offset,power,size in [('Sun',(0,0,4),55,0.015),('Artificial fill',(-1,-2,-1),35,2),('Studio strip',(2,1,-1),55,2)]:
        light=bpy.data.lights.new(name,'AREA');light.energy=power*radius*radius;light.shape='DISK';light.size=size*radius
        o=bpy.data.objects.new(name,light);stage.collection.objects.link(o);o.location=center+Vector(offset)*radius;o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler()
    camera=bpy.data.objects.new('Review camera',bpy.data.cameras.new('Review camera'));stage.collection.objects.link(camera);stage.camera=camera;camera.data.lens=55;camera.data.clip_end=1000
    prefix=Path(prefix);prefix.parent.mkdir(parents=True,exist_ok=True)
    views=[('front',(0,0,1)),('rear',(0,0,-1)),('side',(1,0,0)),('three-quarter',(1,-.7,1.3))]
    if 'roman' in str(master).lower():views.append(('primary-cell-rear',(1,-.4,-.7)))
    for name,d in views:
        # glTF -> Blender direction and centre.
        target=Vector((.4,-2.05,-.2)) if name=='primary-cell-rear' else center
        distance=5.5 if name=='primary-cell-rear' else radius*3.4
        direction=Vector((d[0],-d[2],d[1])).normalized();camera.location=target+direction*distance
        camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler()
        stage.render.filepath=str(prefix)+'-'+name+'.png';bpy.ops.render.render(write_still=True,scene=stage.name)
    window.scene=source;bpy.data.scenes.remove(stage)
    return {'master':str(master),'bounds':[list(lo),list(hi)]}

if __name__=='__main__':
    master,prefix=sys.argv[sys.argv.index('--')+1:]
    print(render_review(master,prefix))
