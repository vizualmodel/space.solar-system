"""Reproducible authoring and export. All coordinates in this module before frame conversion are NASA source Blender coordinates.
Blender --background --factory-startup --python-exit-code 1 --python produce.py -- --craft jwst --cache CACHE --work WORK --output OUTPUT
To export an edited master: same command with --master WORK/jwst-master.blend.
"""
import bpy, sys, math, json, argparse, re, hashlib, struct
from pathlib import Path
from mathutils import Vector, Matrix
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))

p=argparse.ArgumentParser();p.add_argument('--craft',choices=['jwst','roman'],required=True);p.add_argument('--cache',type=Path,required=True);p.add_argument('--work',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--master',type=Path);p.add_argument('--refresh-textures',action='store_true');p.add_argument('--render',action='store_true')
a=p.parse_args(sys.argv[sys.argv.index('--')+1:]);a.work.mkdir(parents=True,exist_ok=True);a.output.mkdir(parents=True,exist_ok=True)

def material(name,color,metal=0,rough=.5):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*color,1);m.use_backface_culling=True
    b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*color,1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough
    return m

def texture(name,kind,size=512):
    y,x=np.mgrid[0:size,0:size]/size
    if kind=='solar':
        # A padded periodic cell tile: no directional shadows or photography.
        gx=np.mod(x*12,1);gy=np.mod(y*24,1);grid=(gx<.025)|(gy<.035);bus=(np.mod(x*48,1)<.025)
        variation=.92+.08*np.sin(np.floor(x*12)*13+np.floor(y*24)*7)
        rgb=np.stack([.016*variation,.033*variation,.085*variation],axis=2);rgb[grid]=(.18,.20,.23);rgb[bus]=(.26,.26,.23)
    else:
        # Seamless, low-amplitude foil normal tile. Creases are optical surface detail.
        rng=np.random.default_rng(8143)
        f=np.fft.fftfreq(size)*size;fy,fx=np.meshgrid(f,f);freq=np.sqrt(fx*fx+fy*fy)
        spectrum=(rng.normal(size=(size,size))+1j*rng.normal(size=(size,size)))*np.exp(-(freq/45)**2)/(1+(freq/7)**2)
        h=np.fft.ifft2(spectrum).real;h=.001*h/max(1e-8,np.std(h))
        dx=(np.roll(h,-1,1)-np.roll(h,1,1))*size*.5;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*size*.5
        n=np.stack([-dx,-dy,np.ones_like(x)],axis=2);n/=np.linalg.norm(n,axis=2,keepdims=True);rgb=n*.5+.5
    rgba=np.concatenate([rgb,np.ones((size,size,1))],axis=2).astype(np.float32)
    im=bpy.data.images.get(name) or bpy.data.images.new(name,size,size);im.colorspace_settings.name='sRGB' if kind=='solar' else 'Non-Color';im.pixels.foreach_set(rgba.ravel());im.update()
    im.filepath_raw=str(a.work/(name+'.png'));im.file_format='PNG';im.save();im.pack();return im

def add_map(m,im,normal=False):
    n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im
    b=m.node_tree.nodes.get('Principled BSDF')
    if normal:
        bump=m.node_tree.nodes.new('ShaderNodeNormalMap');bump.inputs['Strength'].default_value=.22;m.node_tree.links.new(n.outputs['Color'],bump.inputs['Color']);m.node_tree.links.new(bump.outputs['Normal'],b.inputs['Normal'])
    else:m.node_tree.links.new(n.outputs['Color'],b.inputs['Base Color'])

def mesh(name,verts,faces,mat,assembly):
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update();o=bpy.data.objects.new(name,data);bpy.context.scene.collection.objects.link(o);o.data.materials.append(mat);o['assembly']=assembly
    uv=data.uv_layers.new(name='UVMap')
    for poly in data.polygons:
        for li in poly.loop_indices:
            v=data.vertices[data.loops[li].vertex_index].co;uv.data[li].uv=(v.x*.5,v.y*.5)
    return o

def rod(name,start,end,radius,mat,assembly,segments=12):
    d=Vector(end)-Vector(start);bpy.ops.mesh.primitive_cylinder_add(vertices=segments,radius=radius,depth=d.length,location=(Vector(start)+Vector(end))*.5)
    o=bpy.context.object;o.name=name;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.data.materials.append(mat);o['assembly']=assembly
    for poly in o.data.polygons:poly.use_smooth=len(poly.vertices)==4
    return o

def bounds(objects):
    v=[o.matrix_world@Vector(c) for o in objects if o.type=='MESH' for c in o.bound_box]
    lo=Vector([min(c[i] for c in v) for i in range(3)]);hi=Vector([max(c[i] for c in v) for i in range(3)]);return lo,hi

def finalize_glb(file):
    binary=file.read_bytes();length=struct.unpack_from('<I',binary,12)[0];doc=json.loads(binary[20:20+length]);tail=bytearray(binary[20+length:])
    for node in doc.get('nodes',[]):
        if node.get('extras',{}).get('stable_id'):node['name']=node['extras']['stable_id']
    repaired=0
    for m in doc['meshes']:
        for primitive in m['primitives']:
            attrs=primitive['attributes'];ti=attrs.get('TANGENT')
            if ti is None:continue
            material=doc['materials'][primitive['material']]
            if 'normalTexture' not in material:
                # Omit unused tangents rather than shipping degenerate source UV tangents.
                del attrs['TANGENT'];continue
            acc=doc['accessors'][ti];view=doc['bufferViews'][acc['bufferView']];base=8+view.get('byteOffset',0)+acc.get('byteOffset',0);stride=view.get('byteStride',16)
            na=doc['accessors'][attrs['NORMAL']];nv=doc['bufferViews'][na['bufferView']];nb=8+nv.get('byteOffset',0)+na.get('byteOffset',0);ns=nv.get('byteStride',12)
            for i in range(acc['count']):
                tangent=Vector(struct.unpack_from('<fff',tail,base+i*stride));normal=Vector(struct.unpack_from('<fff',tail,nb+i*ns))
                if tangent.length<.5:
                    axis=Vector((1,0,0)) if abs(normal.x)<.8 else Vector((0,1,0));tangent=normal.cross(axis).normalized();repaired+=1
                else:tangent.normalize()
                struct.pack_into('<fff',tail,base+i*stride,*tangent)
    encoded=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode();encoded+=b' '*((-len(encoded))%4)
    file.write_bytes(struct.pack('<III',0x46546c67,2,20+len(encoded)+len(tail))+struct.pack('<II',len(encoded),0x4e4f534a)+encoded+tail)
    print('Repaired degenerate tangent frames:',repaired)

def setup_webb():
    bpy.ops.import_scene.gltf(filepath=str(a.cache/'jwst-a.glb'))
    primary_centers=[]
    for o in bpy.context.scene.objects:
        if o.type=='MESH' and re.search(r':mirror\d+$',o.name):
            pts=[o.matrix_world@v.co for v in o.data.vertices]
            primary_centers.append((int(re.search(r'(\d+)$',o.name).group(1)),sum(v.y for v in pts)/len(pts),sum(v.z for v in pts)/len(pts)))
    foil=texture('foil-normal','foil');solar=texture('solar-cells','solar',1024)
    mats={
        'gold':material('Optical gold',(1,.64,.20),1,.19),
        'silver':material('Aluminized insulation',(.58,.61,.66),.85,.32),
        'pink':material('Coated Kapton warm face',(.38,.21,.24),.72,.38),
        'black':material('Carbon composite',(.012,.017,.023),.15,.62),
        'white':material('Thermal white',(.72,.74,.72),.05,.63),
        'metal':material('Aluminum fittings',(.42,.46,.5),.85,.29),
        'solar':material('Photovoltaic cells',(.04,.07,.17),.45,.32),
        'shield':material('Aluminum cold membrane',(.61,.63,.68),.9,.27),
    }
    for key in ['silver','pink']:add_map(mats[key],foil,True)
    add_map(mats['solar'],solar)
    for o in list(bpy.context.scene.objects):
        if o.type!='MESH':continue
        n=o.name.split(':')[-1];o.name=n
        # The source contains an exploded duplicate flap at x=-18 m, plus oversized obsolete trim hardware.
        if 'flap' in n.lower() or n.startswith('poly_p2_') or n.startswith('flap_hinge') or re.match(r'mirror\d+b?$',n):
            bpy.data.objects.remove(o,do_unlink=True);continue
        for slot in o.material_slots:
            old=slot.material.name.lower()
            key='metal'
            if 'mirror' in old:key='gold'
            elif any(s in old for s in ['black','blk','carbon','graphite']):key='black'
            elif 'sacells' in old:key='solar'
            elif any(s in old for s in ['pink','pmli','pnkmli']):key='pink'
            elif any(s in old for s in ['silver','smli','silv']):key='silver'
            elif 'white' in old or 'ssm' in old:key='white'
            elif 'gold' in old:key='gold'
            slot.material=mats[key]
        o['assembly']='Structure'
        if any(s in n for s in ['hga','lga','omni']):o['assembly']='Antenna'
        elif n.startswith(('slrpnl','sa_')):o['assembly']='Solar array'
        elif n.startswith(('bus','sc_','prop')):o['assembly']='Bus'
        elif any(s in n for s in ['mboom','fwdshield','aftshield']):o['assembly']='Shield supports'
        elif any(s in n for s in ['bafl','iec','ism','stray','twr','tower']):o['assembly']='Optical structure'
    # Source A's paired mirror shells overlap at the optical face. Replace them with
    # 18 unambiguous curved caps, beveled edges and physically separated rear backing.
    for number,cy,cz in sorted(primary_centers):
        def surface(y,z):return .88+(y*y+(z-6.275)**2)/31.76
        verts=[(surface(cy,cz),cy,cz)];steps=8;around=48
        for ring in range(1,steps+1):
            t=ring/steps
            for i in range(around):
                side=i//8;f=(i%8)/8
                th0=side*math.pi/3;th1=(side+1)*math.pi/3
                y=cy+.758*t*((1-f)*math.cos(th0)+f*math.cos(th1));z=cz+.758*t*((1-f)*math.sin(th0)+f*math.sin(th1));verts.append((surface(y,z),y,z))
        faces=[(0,1+i,1+(i+1)%around) for i in range(around)]
        for ring in range(steps-1):
            s=1+ring*around;n=s+around
            for i in range(around):j=(i+1)%around;faces.append((s+i,n+i,n+j,s+j))
        o=mesh(f'Primary segment {number:02}',verts,faces,mats['gold'],'Primary')
        for poly in o.data.polygons:poly.use_smooth=True
        start=1+(steps-1)*around;rim=verts[start:];back=[(x-.09,y,z) for x,y,z in rim]
        mesh(f'Segment {number:02} bevel',rim+[(x-.018,cy+(y-cy)*1.004,cz+(z-cz)*1.004) for x,y,z in rim],[(i,(i+1)%around,(i+1)%around+around,i+around) for i in range(around)],mats['gold'],'Primary')
        mesh(f'Segment {number:02} backing',back,[tuple(reversed(range(around)))],mats['black'],'Primary')
    # Five independently tensioned membranes, measured outer outline 21.197 x 14.162 m.
    # Source outline is retained as a guide; build a mild saddle with actual independent faces.
    outline=[(-11.1,-.95),(-.3,-7.081),(10.097,-.95),(10.097,.95),(-.3,7.081),(-11.1,.95)]
    for layer in range(5):
        shrink=1-layer*.018
        verts=[(0,0,1.8+layer*.18)]
        rings=22;edge_steps=14
        edge=[]
        for j in range(len(outline)):
            p0=outline[j];p1=outline[(j+1)%len(outline)]
            for k in range(edge_steps):
                f=k/edge_steps;edge.append((p0[0]*(1-f)+p1[0]*f,p0[1]*(1-f)+p1[1]*f))
        count=len(edge)
        for ring in range(1,rings+1):
            t=ring/rings
            for x,y in edge:
                x*=shrink*t;y*=shrink*t
                # Fanned edges and restrained tension, no large fabric waves.
                z=1.8+layer*.18+(.22+layer*.12)*t*t+.08*(x/10)**2+.018*math.sin(math.atan2(y,x)*12)*t*(1-t)
                verts.append((x,y,z))
        faces=[]
        for i in range(count):faces.append((0,1+i,1+(i+1)%count))
        for r in range(rings-1):
            start=1+r*count;nxt=start+count
            for i in range(count):j=(i+1)%count;faces.append((start+i,nxt+i,nxt+j,start+j))
        # Outline above is counterclockwise. Two culled surfaces cannot z-fight.
        o=mesh(f'Membrane {layer+1} cold',verts,faces,mats['shield'],'Sunshield')
        # Normals/face winding verified after export by validator and axial review.
        b=mesh(f'Membrane {layer+1} warm',[(x,y,z-.0001) for x,y,z in verts],[tuple(reversed(f)) for f in faces],mats['pink'] if layer<2 else mats['shield'],'Sunshield')
        for v in [o,b]:
            for poly in v.data.polygons:poly.use_smooth=True
        for i,(x,y) in enumerate(outline):
            z=1.8+layer*.18+(.22+layer*.12)+.08*(x*shrink/10)**2
            target=(x*shrink,y*shrink,z)
            rod(f'Layer {layer+1} tension cable {i+1}',target,(x,y,1.5),.005,mats['metal'],'Shield supports',6)
    # Connected edge spreaders and the flown aft momentum trim flap.
    for i,(x,y) in enumerate(outline):rod(f'Spreader {i+1}',(x,y,1.45),(x*.928,y*.928,3.35),.035,mats['silver'],'Shield supports')
    mesh('Momentum trim flap',[(-11.05,-1.15,1.45),(-11.05,1.15,1.45),(-11.6,1.15,3.25),(-11.6,-1.15,3.25)],[(0,1,2,3),(3,2,1,0)],mats['silver'],'Trim flap')
    for y in [-1,1]:rod('Trim attachment',(-10.5,y,1.55),(-11.05,y,1.5),.04,mats['metal'],'Trim flap')
    return dict(pivot=[0,0,.8],matrix=Matrix(((0,-1,0,0),(-1,0,0,0),(0,0,-1,.8),(0,0,0,1))),anchors={'optical_axis':[0,-5.475,1.1],'sun_reference':[0,1,0],'primary':[0,-5.475,1.1],'shield':[0,-1.9,0],'bus':[0,0,0],'detail_a':[2.3,-5.5,1.2],'detail_b':[6.7,-1.8,0]},sun=[0,1,0])

def setup_roman():
    import bmesh
    bpy.ops.import_scene.gltf(filepath=str(a.cache/'roman-a.glb'))
    foil=texture('foil-normal','foil');solar=texture('solar-cells','solar',1024)
    silver=material('Roman aluminized MLI',(.56,.58,.61),.83,.38);add_map(silver,foil,True)
    white=material('Roman thermal white',(.7,.72,.72),.04,.65);add_map(white,foil,True)
    black=material('Roman black carbon',(.009,.013,.018),.08,.7)
    metal=material('Roman aluminum hardware',(.4,.44,.49),.88,.27)
    cells=material('Roman photovoltaic glass',(.02,.035,.09),.5,.34);add_map(cells,solar)
    optic=material('Roman protected silver optics',(.87,.89,.92),1,.12)
    gold=material('Roman harness foil',(.62,.38,.1),.85,.4)
    # NASA's 2015 A mesh uses inches. Only the external aft bus and exposed
    # bridgework survive the configuration update. Geometry is selected by region
    # AND material; old SASS, hood, optical placeholders and HGA are excluded.
    source=[o for o in bpy.context.scene.objects if o.type=='MESH'];groups={}
    for o in source:
        data=o.data
        for poly in data.polygons:
            name=data.materials[poly.material_index].name
            coords=[(o.matrix_world@data.vertices[v].co)*.0254 for v in poly.vertices];cx=sum(v.x for v in coords)/len(coords)
            if any(s in name for s in ['solar','schnoozle','hood','lens','rear-dish','Afta-black-sm']):continue
            bridge='bridgework' in name
            if not bridge and cx<1.6:continue
            mat=metal if bridge else silver
            if any(s in name for s in ['black','underside','Instrument']):mat=black
            elif 'side-panels' in name or 'reflector' in name:mat=white
            elif 'bronze' in name:mat=gold
            assembly='Support truss' if bridge else 'Bus'
            key=(assembly,mat.name);g=groups.setdefault(key,dict(v=[],f=[],mat=mat));s=len(g['v']);g['v'].extend(coords);g['f'].append(tuple(range(s,s+len(coords))))
    for o in source:bpy.data.objects.remove(o,do_unlink=True)
    for (assembly,name),g in groups.items():
        o=mesh(assembly+' / NASA A / '+name,g['v'],g['f'],g['mat'],assembly)
        bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001);bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.0000001);bm.to_mesh(o.data);bm.free();o.data.update()
    def ring(name,x,rout,rin,mat,assembly,segments=128):
        vs=[(x,r*math.cos(i*2*math.pi/segments),r*math.sin(i*2*math.pi/segments)) for r in [rout,rin] for i in range(segments)]
        return mesh(name,vs,[(i,i+segments,(i+1)%segments+segments,(i+1)%segments) for i in range(segments)],mat,assembly)
    # Independent exterior scale: 3.30 m inferred OBA envelope; not the 2.4 m optic.
    n=128;xs=[-.3,-1.2,-2.2,-3.2,-4.2];vs=[]
    for row,x in enumerate(xs):
        for i in range(n):
            angle=i*2*math.pi/n
            # Rounded octagonal insulation with small, restrained seam relief.
            oct_r=1.65*math.cos(math.pi/8)/math.cos((angle+math.pi/8)%(math.pi/4)-math.pi/8)
            r=oct_r+.004*math.sin(i*math.pi/8+row*2)
            vs.append((x,r*math.cos(angle),r*math.sin(angle)))
    faces=[]
    for row in range(len(xs)-1):
        for i in range(n):j=(i+1)%n;faces.append((row*n+i,(row+1)*n+i,(row+1)*n+j,row*n+j))
    barrel=mesh('Outer barrel insulation',vs,faces,silver,'Outer barrel')
    for poly in barrel.data.polygons:poly.use_smooth=True
    # A continuous dark inner tube, annular rim and separated knife-edge baffles.
    vs=[(x,1.395*math.cos(i*2*math.pi/n),1.395*math.sin(i*2*math.pi/n)) for x in [-4.2,-.25] for i in range(n)]
    mesh('Interior light baffle tube',vs,[(i+n,(i+1)%n+n,(i+1)%n,i) for i in range(n)],black,'Aperture')
    # Opaque dark rear termination prevents sight through the primary's bore into
    # unrelated exterior bus meshes. It is not a visible instrument or cutaway.
    mesh('Dark focal cavity stop',[(-.2,1.39*math.cos(i*2*math.pi/64),1.39*math.sin(i*2*math.pi/64)) for i in range(64)],[tuple(reversed(range(64)))],black,'Aperture')
    ring('Aperture rim',-4.205,1.65,1.395,white,'Aperture')
    for j in range(19):
        x=-4.15+j*.195;ring(f'Interior baffle {j+1:02}',x,1.395,1.345,black,'Aperture')
    for x in [-3.9,-2.65,-1.4]:
        # Circumferential insulation straps and real geometric seam edges.
        r=1.665
        def strap_radius(th):return r*math.cos(math.pi/8)/math.cos((th+math.pi/8)%(math.pi/4)-math.pi/8)
        v=[(xx,strap_radius(i*2*math.pi/n)*math.cos(i*2*math.pi/n),strap_radius(i*2*math.pi/n)*math.sin(i*2*math.pi/n)) for xx in [x-.035,x+.035] for i in range(n)]
        mesh(f'Thermal strap {x}',v,[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)],white,'Outer barrel')
        for j in range(8):
            angle=j*math.pi/4;y=strap_radius(angle)*math.cos(angle);z=strap_radius(angle)*math.sin(angle)
            rod('Blanket clamp',(x-.05,y,z),(x+.05,y,z),.025,metal,'Mounting hardware',10)
    # Optical primary diameter is independently fixed at 2.4 m; it is deep inside.
    ring('Primary silver face',-.65,1.2,.23,optic,'Optics',192)
    ring('Primary black central baffle',-.72,.25,.19,black,'Optics',96)
    from roman_primary_cell import build as build_primary_cell
    build_primary_cell(dict(black=black,metal=metal,silver=silver))
    for j in range(6):
        th=j*math.pi/3;rod('Secondary spider',(-3.85,.22*math.cos(th),.22*math.sin(th)),(-3.85,1.39*math.cos(th),1.39*math.sin(th)),.018,black,'Optics',8)
    rod('Secondary housing',(-3.9,0,0),(-3.55,0,0),.24,black,'Optics',64)
    ring('Secondary rear rim',-3.92,.255,.23,metal,'Optics',64)
    # Six SASS panels: two fixed centre panels and four deployed outer panels.
    # 3 columns x 2 rows, 4.400 m span measured independently of barrel diameter.
    for row in range(2):
        x0=-3.7+row*3.2;x1=x0+3.175
        for col in range(3):
            y0=-2.2+col*(4.4/3);y1=y0+4.4/3-.016 if col<2 else 2.2
            z=1.78
            verts=[(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)]
            panel=mesh(f'SASS panel {row*3+col+1}',verts,[(0,1,2,3)],cells,'Solar array')
            for li,uv in zip(panel.data.polygons[0].loop_indices,[(0,0),(0,1),(1,1),(1,0)]):panel.data.uv_layers.active.data[li].uv=uv
            mesh(f'SASS rear {row*3+col+1}',[(x,y,z-.03) for x,y,z in verts],[(3,2,1,0)],black,'Solar array')
            for i in range(4):rod('Panel perimeter',verts[i],verts[(i+1)%4],.014,metal,'Solar array',8)
            if col!=1:
                y=(-4.4/6 if col==0 else 4.4/6)
                for x in [x0+.2,x1-.2]:rod('SASS hinge',(x,y-.06,z-.015),(x,y+.06,z-.015),.035,metal,'Solar attachments',12)
    for x in [-3.3,-.7,1.4]:
        for y in [-.7,.7]:rod('SASS stand-off',(x,y,1.25),(x,y,1.765),.045,metal,'Solar attachments',12)
    for y in [-.7,.7]:rod('SASS mounting rail',(-3.4,y,1.3),(2.05,y,1.3),.045,metal,'Solar attachments',12)
    # Deployed aperture cover: asymmetric forward extension, dark inside and
    # insulated exterior. Overall length to the aft bus is 12.700 m.
    around=64;rows=12;outer=[]
    for row in range(rows+1):
        t=row/rows
        for i in range(around+1):
            th=i*math.pi/around;r=1.67
            extension=3.8993*math.sin(th)**1.45
            outer.append((-4.2-t*extension,r*math.cos(th),(r+.17*t)*math.sin(th)))
    fs=[]
    for row in range(rows):
        for i in range(around):k=row*(around+1)+i;fs.append((k,k+around+1,k+around+2,k+1))
    mesh('Deployed aperture cover exterior',outer,fs,white,'Aperture cover')
    mesh('Deployed aperture cover lining',[(x,y*.998,z-.008) for x,y,z in outer],[tuple(reversed(f)) for f in fs],black,'Aperture cover')
    for th in [0,math.pi/4,math.pi/2,3*math.pi/4,math.pi]:
        end=(-4.2-3.8993*math.sin(th)**1.45,1.67*math.cos(th),1.84*math.sin(th))
        start=(-4.18,1.67*math.cos(th),1.67*math.sin(th));rod('DAC telescoping rib',start,end,.018,metal,'Aperture cover',12)
    # Updated single 1.7 m HGA and deployed aft mast, unlike either old download.
    rod('HGA deployed mast',(3.5,0,.65),(3.75,0,3.1),.09,silver,'Antenna',32)
    rod('HGA gimbal',(3.75,0,3.0),(3.75,0,3.26),.17,metal,'Antenna',48)
    center=Vector((3.75,0,3.26));verts=[tuple(center)];rings=16;seg=96
    for row in range(1,rings+1):
        r=.85*row/rings
        for i in range(seg):th=i*2*math.pi/seg;verts.append(tuple(center+Vector((r*math.cos(th),r*math.sin(th),.29*(r/.85)**2))))
    faces=[(0,1+i,1+(i+1)%seg) for i in range(seg)]
    for row in range(rings-1):
        s=1+row*seg;nx=s+seg
        for i in range(seg):j=(i+1)%seg;faces.append((s+i,nx+i,nx+j,s+j))
    dish=mesh('High gain antenna reflector',verts,faces,metal,'Antenna');dish.data.materials[0].use_backface_culling=False
    for poly in dish.data.polygons:poly.use_smooth=True
    for i in range(12):
        th=i*math.pi/6;rod('HGA back rib',center,(center.x+.83*math.cos(th),.83*math.sin(th),center.z+.27),.009,metal,'Antenna',8)
    return dict(pivot=[2.6,0,0],matrix=Matrix(((0,-1,0,0),(1,0,0,-2.6),(0,0,1,0),(0,0,0,1))),anchors={'optical_axis':[0,0,6.8],'sun_reference':[0,1,0],'aperture':[0,0,6.8],'bus':[0,0,0],'detail_a':[0,0,6.8],'detail_b':[1.45,1.78,1.2]},sun=[0,1,0])

def make_master():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    frame=setup_webb() if a.craft=='jwst' else setup_roman()
    root=bpy.data.objects.new(a.craft+'-root',None);bpy.context.scene.collection.objects.link(root)
    for o in list(bpy.context.scene.objects):
        if o.type=='MESH':
            transform=frame['matrix']@o.matrix_world.copy()
            o.parent=None;o.matrix_parent_inverse=Matrix.Identity(4);o.matrix_basis=Matrix.Identity(4)
            o.data.transform(transform);o.data.update();o.parent=root
    # glTF coordinates -> Blender coordinates (x,-z,y), inverse of export Y-up conversion.
    for name,position in frame['anchors'].items():
        o=bpy.data.objects.new(name,None);bpy.context.scene.collection.objects.link(o);o.location=(position[0],-position[2],position[1]);o.parent=root;o['anchor']=True
    root['asset_revision']='1.0.1' if a.craft=='roman' else '1.0.0';root['units']='metres';root['frame']='glTF +Z boresight, +Y projected Sun reference, +X=+Y cross +Z';root['pivot']='Visual bus pivot; not a measured centre of mass';root['sun_normal']=frame['sun']
    bpy.context.scene.unit_settings.system='METRIC';bpy.context.scene.unit_settings.scale_length=1
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(a.work/(a.craft+'-master.blend')))
    return frame

def export_levels():
    source=bpy.context.scene
    root=next(o for o in source.objects if o.name==a.craft+'-root')
    lo,hi=bounds(source.objects)
    def gl(v):return [v.x,v.z,-v.y]
    points=[Vector(gl(o.matrix_world@Vector(c))) for o in source.objects if o.type=='MESH' for c in o.bound_box]
    glo=Vector([min(v[i] for v in points) for i in range(3)]);ghi=Vector([max(v[i] for v in points) for i in range(3)]);center=(glo+ghi)*.5;radius=max((v-center).length for v in points)
    anchors={o.name:gl(o.location) for o in source.objects if o.get('anchor')}
    records=[]
    for level in range(3):
        scene=bpy.data.scenes.new(f'Export LOD {level}');bpy.context.window.scene=scene
        copies=[]
        for o in source.objects:
            if o.type not in ['MESH','EMPTY']:continue
            if o.type=='EMPTY' and o!=root and not o.get('anchor'):continue
            c=o.copy();c.parent=None;c.matrix_world=o.matrix_world.copy();c['stable_id']=o.name
            if o.type=='MESH':
                c.data=o.data.copy();c['assembly']=o.get('assembly','Structure')
                extent=max(o.dimensions)
                protected=bool(re.match(r'mirror\d+$',o.name)) or 'Membrane' in o.name or o.get('assembly') in ['Trim flap','Solar array']
                if level==2 and extent<.25 and not protected:continue
                if level==1 and extent<.035 and not protected:continue
                if level==2 and a.craft=='roman':
                    if o.get('assembly')=='Bus':
                        import bmesh
                        bm=bmesh.new();bm.from_mesh(c.data)
                        bmesh.ops.dissolve_limit(bm,angle_limit=.025,verts=list(bm.verts),edges=list(bm.edges),delimit={'MATERIAL'})
                        bm.to_mesh(c.data);bm.free();c.data.update()
                    if o.name.startswith('Interior baffle ') and int(o.name.split()[-1]) not in [1,10,19]:continue
                    if o.name.startswith('Thermal strap'):continue
                    if o.name=='Outer barrel insulation':
                        vs=[o.data.vertices[row*128+i*4].co.copy() for row in range(5) for i in range(32)]
                        fs=[]
                        for row in range(4):
                            for i in range(32):j=(i+1)%32;fs.append((row*32+i,(row+1)*32+i,(row+1)*32+j,row*32+j))
                        d=bpy.data.meshes.new('Outer barrel silhouette');d.from_pydata(vs,[],fs);d.materials.append(o.data.materials[0]);c.data=d
                if level==2 and a.craft=='jwst' and o.get('assembly')=='Primary':
                    if o.name.startswith('Primary segment'):
                        vs=[o.data.vertices[0].co.copy()]+[o.data.vertices[337+i*8].co.copy() for i in range(6)]
                        d=bpy.data.meshes.new(o.name+' silhouette');d.from_pydata(vs,[],[(0,1+i,1+(i+1)%6) for i in range(6)]);d.materials.append(o.data.materials[0]);c.data=d
                    elif 'backing' in o.name:
                        vs=[o.data.vertices[i*8].co.copy() for i in range(6)];d=bpy.data.meshes.new(o.name+' silhouette');d.from_pydata(vs,[],[tuple(range(6))]);d.materials.append(o.data.materials[0]);c.data=d
                    else:continue
                if a.craft=='jwst' and extent>.8 and any(s in o.name.lower() for s in ['arm','leg','tower','twr','post']) and o.get('assembly') not in ['Solar array','Sunshield']:
                    c['assembly']='Essential struts'
            scene.collection.objects.link(c);copies.append(c)
        # Batch by assembly/material without context-sensitive edit-mode operations.
        groups={}
        for o in list(scene.objects):
            if o.type!='MESH':continue
            data=o.data;uv=data.uv_layers.active
            for poly in data.polygons:
                mat=data.materials[poly.material_index]
                key=(o.get('assembly','Structure'),mat.name)
                g=groups.setdefault(key,dict(verts=[],faces=[],uv=[],smooth=[],lookup={},material=mat))
                face=[];coords=[]
                for li in poly.loop_indices:
                    vi=data.loops[li].vertex_index;vk=(o.name,vi)
                    if vk not in g['lookup']:
                        g['lookup'][vk]=len(g['verts']);g['verts'].append(o.matrix_world@data.vertices[vi].co)
                    face.append(g['lookup'][vk]);coords.append(tuple(uv.data[li].uv) if uv else (0,0))
                g['faces'].append(face);g['uv'].append(coords);g['smooth'].append(poly.use_smooth)
            bpy.data.objects.remove(o,do_unlink=True)
        export_root=next(c for c in scene.objects if c.get('stable_id')==a.craft+'-root')
        for c in list(scene.objects):
            if c.type=='EMPTY' and c!=export_root:c.parent=export_root
        for (assembly,mat),g in groups.items():
            data=bpy.data.meshes.new(assembly+' / '+mat);data.from_pydata(g['verts'],[],g['faces']);data.update();uv=data.uv_layers.new(name='UVMap')
            for i,poly in enumerate(data.polygons):
                poly.use_smooth=g['smooth'][i]
                for j,li in enumerate(poly.loop_indices):uv.data[li].uv=g['uv'][i][j]
            o=bpy.data.objects.new(assembly+' / '+mat,data);scene.collection.objects.link(o);data.materials.append(g['material']);o.parent=export_root;o['stable_id']=assembly+' / '+mat
            if level and len(data.polygons)>16:
                bpy.context.view_layer.objects.active=o;o.select_set(True)
                # Reduction is bounded to a named physical assembly and material.
                if assembly=='Sunshield':ratio=.10 if level==1 else .018
                elif assembly=='Primary':ratio=.65 if level==1 else 1
                elif assembly=='Essential struts':ratio=.85 if level==1 else (.7 if 'Carbon' in mat else .06)
                elif a.craft=='roman' and assembly=='Bus' and level==2:ratio=.10
                elif a.craft=='roman' and assembly=='Aperture':ratio=.3 if level==1 else .5
                elif a.craft=='roman' and assembly=='Primary cell':ratio=.7 if level==1 else .4
                elif a.craft=='roman' and assembly=='Outer barrel' and level==2:ratio=1
                elif a.craft=='roman' and assembly=='Antenna' and level==2:ratio=.35
                elif a.craft=='roman' and assembly=='Solar attachments' and level==2:ratio=.5
                elif assembly=='Solar array':ratio=.6 if level==1 else .28
                else:ratio=.14 if level==1 else (.035 if a.craft=='jwst' else .025)
                mod=o.modifiers.new('Assembly reduction','DECIMATE');mod.ratio=ratio;mod.use_collapse_triangulate=True
                bpy.ops.object.modifier_apply(modifier=mod.name);o.select_set(False)
            # Triangulate only the export copy, including planar membranes and trim.
            bpy.context.view_layer.objects.active=o;o.select_set(True)
            tri=o.modifiers.new('Export triangulation','TRIANGULATE');bpy.ops.object.modifier_apply(modifier=tri.name);o.select_set(False)
        filename=f'{a.craft}-lod{level}.glb';file=a.output/filename
        bpy.ops.export_scene.gltf(filepath=str(file),use_active_scene=True,export_format='GLB',export_yup=True,export_extras=True,export_cameras=False,export_lights=False,export_apply=True,export_texcoords=True,export_normals=True,export_tangents=True,export_materials='EXPORT',export_animations=False,export_image_format='AUTO')
        # Blender datablock names are globally unique across authoring/export scenes.
        # Restore stable exported IDs without touching the binary geometry chunk.
        finalize_glb(file)
        triangles=0
        for o in scene.objects:
            if o.type=='MESH':o.data.calc_loop_triangles();triangles+=len(o.data.loop_triangles)
        records.append(dict(level=level,path=f'/models/spacecraft/{a.craft}/{filename}',bytes=file.stat().st_size,sha256=hashlib.sha256(file.read_bytes()).hexdigest(),triangles=triangles,meshes=len([o for o in scene.objects if o.type=='MESH'])))
        bpy.context.window.scene=source
        for o in list(scene.objects):bpy.data.objects.remove(o,do_unlink=True)
        bpy.data.scenes.remove(scene)
    manifest=dict(id=a.craft,revision=root.get('asset_revision','1.0.0'),units='metres',axes=dict(boresight='+Z',projectedSun='+Y',right='+X = +Y cross +Z'),pivot=root['pivot'],bounds=dict(min=list(glo),max=list(ghi),dimensions=list(ghi-glo),sphere=dict(center=list(center),radius=radius)),anchors=anchors,sunNormal=list(root['sun_normal']),lods=records,textures=[dict(name=i.name,width=i.size[0],height=i.size[1],colorSpace=i.colorspace_settings.name) for i in bpy.data.images if i.type=='IMAGE' and i.name in ['foil-normal','solar-cells']],source=f'NASA {a.craft} A; assembly corrections in tools/spacecraft/produce.py',approximations=['Illustrative deployed static configuration; no flight attitude or mission trajectory','Foil normals and panel cell patterns are authored approximations; no engineering tolerances implied'])
    manifest['approximations'].append('Inherited NASA A rear enclosure and mast retain an unresolved overall-height discrepancy; 12.0045 m Sun-normal full bound is not validated as the flown envelope.' if a.craft=='jwst' else 'Exterior barrel diameter, aperture-cover contour, aft hardware and attachment details are inferred from public imagery; retained old-source aft geometry is not final engineering CAD.')
    manifest['sourceReferences']=(['https://science.nasa.gov/3d-resources/james-webb-space-telescope-a/','https://science.nasa.gov/mission/webb/fact-sheet/','https://science.nasa.gov/mission/webb/webbs-sunshield/','https://science.nasa.gov/svs/james-webb-space-telescope-sunshield-deployment-beauty-shots/','https://svs.gsfc.nasa.gov/13546/'] if a.craft=='jwst' else ['https://science.nasa.gov/3d-resources/nancy-grace-roman-space-telescope-a/','https://svs.gsfc.nasa.gov/14971/','https://svs.gsfc.nasa.gov/14970/','https://svs.gsfc.nasa.gov/20416/','https://science.nasa.gov/mission/roman-space-telescope/frequently-asked-questions/'])
    manifest['sunFacingReference']='Webb warm membrane/bus normal' if a.craft=='jwst' else 'Roman SASS photovoltaic front normal'
    manifest['calibration']=dict(reference='Sunshield membrane endpoints',metres=[21.197,14.162],note='Overall bounds include booms, antennas and trim hardware; nominal primary aperture is approximately 6.5 m, with a 6.1 by 6.6 m segmented outline.') if a.craft=='jwst' else dict(reference='Deployed axial envelope including antenna overhang; SASS panel span',metres=[12.7,4.4],note='Exterior barrel diameter is independently inferred as 3.30 m; primary optical diameter is 2.4 m. No exterior scaling from mirror diameter.')
    (a.output/'manifest.json').write_text(json.dumps(manifest,indent=2))
    print('MANIFEST',json.dumps(manifest))

if a.master:
    bpy.ops.wm.open_mainfile(filepath=str(a.master))
    if a.refresh_textures:
        texture('foil-normal','foil');texture('solar-cells','solar',1024)
        bpy.ops.wm.save_as_mainfile(filepath=str(a.master))
else:make_master()
export_levels()
