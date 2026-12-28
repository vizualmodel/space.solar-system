"""Extract reference movie frames locally with Blender's sequencer (no remote analysis)."""
import bpy,sys
from pathlib import Path
video,out=sys.argv[sys.argv.index('--')+1:];out=Path(out);out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
editor=s.sequence_editor_create();strip=editor.strips.new_movie('Official NASA reference',video,channel=1,frame_start=1)
s.render.resolution_x=1920;s.render.resolution_y=1080;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.use_sequencer=True;s.view_settings.view_transform='Standard'
for i,frame in enumerate([1,int(strip.frame_duration*.20),int(strip.frame_duration*.40),int(strip.frame_duration*.60),int(strip.frame_duration*.80)]):
    s.frame_set(frame);s.render.filepath=str(out/f'roman-ref-{i}.jpg');bpy.ops.render.render(write_still=True)
print('Frames',strip.frame_duration)
