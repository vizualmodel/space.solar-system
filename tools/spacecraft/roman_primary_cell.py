"""Roman's opaque primary substrate and structural aft cell, in source metres.

The enclosure is an illustrative exterior, not a cutaway or engineering CAD.
It closes the space between the barrel and retained NASA truss attachments.
The optical face remains the separately authored 2.4 m primary.
"""
import math
import bpy
from mathutils import Matrix, Vector


def build(materials, frame=None, parent=None):
    frame = frame or Matrix.Identity(4)
    objects = []
    scene = parent.users_scene[0] if parent is not None else bpy.context.scene

    def mesh(name, vertices, faces, material):
        data = bpy.data.meshes.new(name)
        data.from_pydata([frame @ Vector(v) for v in vertices], [], faces)
        data.update()
        obj = bpy.data.objects.new(name, data)
        scene.collection.objects.link(obj)
        data.materials.append(materials[material])
        obj['assembly'] = 'Primary cell'
        obj.parent = parent
        uv = data.uv_layers.new(name='UVMap')
        for polygon in data.polygons:
            for li in polygon.loop_indices:
                v = data.vertices[data.loops[li].vertex_index].co
                uv.data[li].uv = (v.x * .5, v.z * .5)
        objects.append(obj)
        return obj

    def annular_solid(name, front, rear, outer, inner, material, count=96):
        vertices = [(x, radius * math.cos(i * math.tau / count), radius * math.sin(i * math.tau / count))
                    for x in [front, rear] for radius in [outer, inner] for i in range(count)]
        faces = []
        for i in range(count):
            j = (i + 1) % count
            # Front (-X), rear (+X), outer and bore walls. Closed and culled.
            faces.extend([(i, count+i, count+j, j),
                          (2*count+i, 2*count+j, 3*count+j, 3*count+i),
                          (i, j, 2*count+j, 2*count+i),
                          (count+i, 3*count+i, 3*count+j, count+j)])
        return mesh(name, vertices, faces, material)

    # Substrate behind the silver front face: a real volume, not a second silver
    # face on the rear. The small axial separation avoids coincident surfaces.
    annular_solid('Primary mirror substrate', -.649, -.50, 1.20, .23, 'black')
    annular_solid('Primary retaining collar', -.665, -.47, 1.235, 1.202, 'metal')

    # The front shoulder intersects the barrel's aft rim. The rear plane at
    # x=.70 receives the major retained truss terminals measured at x~.60-.64.
    # A closed back prevents a rear view from looking through a culled mirror.
    count = 64
    # Keep the transition inside the barrel until its x=-.30 rear edge, then
    # flare outward. This avoids intersecting the octagonal blanket sidewall.
    profile = [(-.52, 1.25), (-.31, 1.49), (-.295, 1.665), (.63, 1.54), (.70, 1.47)]
    vertices = [(x, radius * math.cos(i * math.tau / count), radius * math.sin(i * math.tau / count))
                for x, radius in profile for i in range(count)]
    faces = [tuple(reversed(range(count)))]
    for row in range(len(profile)-1):
        for i in range(count):
            j = (i+1) % count
            faces.append((row*count+i, row*count+j, (row+1)*count+j, (row+1)*count+i))
    faces.append(tuple((len(profile)-1)*count+i for i in range(count)))
    enclosure=mesh('Telescope aft cell enclosure', vertices, faces, 'silver')
    for polygon in enclosure.data.polygons:
        polygon.use_smooth=len(polygon.vertices)==4

    # Small mounting lands lie on the back of the cell at the measured major
    # truss terminal radii. They make the attachment path readable in profile.
    for number, (y, z) in enumerate([(-.531, -1.096), (-.219, -.913), (.136, -.710),
                                     (.468, -.654), (.811, -.857), (.348, -.449),
                                     (.348, -.035), (.348, .384)], 1):
        c = 12
        v = [(x, y+.075*math.cos(i*math.tau/c), z+.075*math.sin(i*math.tau/c))
             for x in [.60, .73] for i in range(c)]
        f = [tuple(reversed(range(c))), tuple(c+i for i in range(c))]
        f += [(i, (i+1)%c, (i+1)%c+c, i+c) for i in range(c)]
        mesh(f'Cell mounting land {number:02}', v, f, 'metal')
    return objects
