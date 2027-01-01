"""Genera public/modelos/{oveja,leon,oso}.glb con Blender (pip install bpy).
Uso: python blender/animales.py [carpeta_vistas]"""
import math, os, random, sys
import bpy
from mathutils import Vector

SALIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'modelos')
random.seed(7)

def lineal(c):
    return tuple(((v / 255) / 12.92 if v / 255 <= 0.04045 else (((v / 255) + 0.055) / 1.055) ** 2.4) for v in c) + (1,)

def material(nombre, rgb):
    m = bpy.data.materials.get(nombre) or bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lineal(rgb)
    b.inputs['Roughness'].default_value = 0.9
    m.diffuse_color = lineal(rgb)
    return m

def bola(centro, escala, giro=(0, 0, 0), sub=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, location=centro)
    o = bpy.context.object
    o.scale, o.rotation_euler = escala, giro
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o

def unir(partes, nombre, mat, voxel=None, caras=None):
    bpy.ops.object.select_all(action='DESELECT')
    for p in partes:
        p.select_set(True)
    bpy.context.view_layer.objects.active = partes[0]
    if len(partes) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = nombre
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if voxel:  # funde las esferas en una sola superficie orgánica
        o.data.remesh_voxel_size = voxel
        bpy.ops.object.voxel_remesh()
    if caras and len(o.data.polygons) > caras:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = caras / len(o.data.polygons)
        bpy.ops.object.modifier_apply(modifier='d')
    o.data.materials.clear()
    o.data.materials.append(mat)
    for f in o.data.polygons:
        f.use_smooth = True
    return o

def pivote(o, punto):
    bpy.context.scene.cursor.location = punto
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')

def patas(mat, mat_pie, x, y_del, y_tras, alto, grosor):
    # pata0..pata3: el juego las mueve al caminar (pivote en la cadera).
    for i, (px, py) in enumerate([(-x, -y_del), (x, -y_del), (-x, y_tras), (x, y_tras)]):
        partes = [bola((px, py, alto * (0.85 - 0.17 * k)), (grosor * (1.15 - 0.1 * k),) * 2 + (alto * 0.2,)) for k in range(5)]
        pata = unir(partes, f'pata{i}', mat, voxel=0.045, caras=260)
        pie = unir([bola((px, py - grosor * 0.35, grosor * 0.55), (grosor * 1.05, grosor * 1.35, grosor * 0.6), sub=2)], f'pie{i}', mat_pie)
        pivote(pata, (px, py, alto))
        pie.parent = pata
        pie.matrix_parent_inverse = pata.matrix_world.inverted()

def ojos(x, y, z, r):
    negro, blanco = material('ojo', (20, 14, 10)), material('brillo', (255, 255, 255))
    for s in (-1, 1):
        unir([bola((s * x, y, z), (r,) * 3, sub=2)], 'ojo', negro)
        unir([bola((s * x - r * 0.3, y - r * 0.85, z + r * 0.35), (r * 0.28,) * 3, sub=1)], 'brillo', blanco)

def oveja():
    lana, cara = material('lana', (244, 239, 226)), material('cara', (74, 60, 50))
    rizos = [bola((0, 0.05, 0.78), (0.42, 0.62, 0.38))]
    for i in range(70):
        u, v = random.uniform(-1, 1), random.uniform(0, math.tau)
        r = math.sqrt(1 - u * u)
        rizos.append(bola((0.4 * r * math.cos(v), 0.05 + 0.6 * u, 0.78 + 0.36 * r * math.sin(v)), (random.uniform(0.12, 0.17),) * 3, sub=2))
    unir(rizos, 'cuerpo', lana, voxel=0.045, caras=2200)
    unir([bola((0, -0.72, 1.0), (0.2, 0.24, 0.22)), bola((0, -0.88, 0.92), (0.14, 0.17, 0.13))], 'cabeza', cara, voxel=0.035, caras=600)
    unir([bola((x, -0.68 + y, 1.23), (0.12, 0.11, 0.09), sub=2) for x, y in ((-0.08, 0), (0.08, 0), (0, 0.06))], 'copete', lana, voxel=0.035, caras=300)
    for s in (-1, 1):
        unir([bola((s * 0.27, -0.66, 1.05), (0.15, 0.06, 0.07), (0, s * 0.5, 0), 2)], 'oreja', cara)
    unir([bola((0, 0.7, 0.85), (0.13, 0.13, 0.13), sub=2)], 'cola', lana)
    ojos(0.1, -0.91, 1.05, 0.04)
    patas(cara, material('pezuna', (40, 30, 24)), 0.23, 0.33, 0.38, 0.55, 0.085)

def leon():
    piel, melena = material('piel', (214, 160, 70)), material('melena', (138, 74, 28))
    crema, nariz = material('crema', (240, 214, 160)), material('nariz', (70, 40, 30))
    unir([bola((0, 0.15, 1.0), (0.4, 0.72, 0.38)), bola((0, -0.3, 1.08), (0.46, 0.4, 0.46)), bola((0, 0.6, 1.02), (0.36, 0.36, 0.38))], 'cuerpo', piel, voxel=0.05, caras=1800)
    mechones = [bola((0, -0.55, 1.4), (0.46, 0.34, 0.5))]
    for i in range(34):
        a = i / 34 * math.tau * 2
        radio, y = (0.5, -0.62) if i % 2 else (0.43, -0.42)
        mechones.append(bola((radio * math.cos(a), y, 1.4 + radio * 1.05 * math.sin(a)), (0.13, 0.12, 0.2), (0, math.pi / 2 - a, 0), 2))
    unir(mechones, 'melena', melena, voxel=0.045, caras=2400)
    unir([bola((0, -0.86, 1.45), (0.32, 0.27, 0.31))], 'cabeza', piel)
    unir([bola((s * 0.1, -1.1, 1.32), (0.13, 0.12, 0.1), sub=2) for s in (-1, 1)] + [bola((0, -1.04, 1.21), (0.13, 0.1, 0.07), sub=2)], 'hocico', crema)
    unir([bola((0, -1.22, 1.39), (0.08, 0.05, 0.055), sub=2)], 'nariz', nariz)
    for s in (-1, 1):
        unir([bola((s * 0.27, -0.84, 1.76), (0.11, 0.07, 0.11), sub=2)], 'oreja', piel)
    ojos(0.13, -1.1, 1.52, 0.05)
    cola = [bola((0, 0.9 + 0.075 * i, 1.05 + 0.004 * i * i * 1.6), (0.07, 0.09, 0.07), sub=2) for i in range(9)]
    unir(cola, 'cola', piel, voxel=0.035, caras=500)
    unir([bola((0, 1.53, 1.5), (0.12, 0.14, 0.15), sub=2)], 'borla', melena)
    patas(piel, crema, 0.27, 0.36, 0.55, 0.85, 0.14)

def oso():
    piel, claro, nariz = material('piel', (100, 66, 42)), material('claro', (178, 134, 92)), material('nariz', (28, 18, 14))
    unir([bola((0, 0.2, 1.08), (0.56, 0.78, 0.54)), bola((0, -0.28, 1.25), (0.55, 0.45, 0.56)), bola((0, 0.62, 1.05), (0.52, 0.42, 0.52)), bola((0, -0.65, 1.38), (0.36, 0.34, 0.36))], 'cuerpo', piel, voxel=0.055, caras=2400)
    unir([bola((0, -0.95, 1.52), (0.4, 0.34, 0.37))], 'cabeza', piel)
    unir([bola((0, -1.27, 1.42), (0.19, 0.2, 0.15))], 'hocico', claro)
    unir([bola((0, -1.47, 1.48), (0.09, 0.06, 0.065), sub=2)], 'nariz', nariz)
    for s in (-1, 1):
        unir([bola((s * 0.29, -0.89, 1.86), (0.14, 0.09, 0.14), sub=2)], 'oreja', piel)
        unir([bola((s * 0.29, -0.96, 1.86), (0.08, 0.04, 0.08), sub=2)], 'oreja_in', claro)
    ojos(0.15, -1.25, 1.62, 0.048)
    unir([bola((0, 1.04, 1.2), (0.13, 0.13, 0.13), sub=2)], 'cola', piel)
    patas(piel, claro, 0.36, 0.36, 0.55, 0.85, 0.2)

def vista(ruta):
    sc = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.location = (2.9, -3.9, 2.3)
    cam.rotation_euler = (Vector((0, 0, 0.9)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 55
    sc.camera = cam
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
    sol.data.energy, sol.rotation_euler = 3, (math.radians(45), 0, math.radians(35))
    sc.collection.objects.link(sol)
    mundo = bpy.data.worlds.new('m')
    mundo.use_nodes = True
    mundo.node_tree.nodes['Background'].inputs['Color'].default_value = lineal((156, 203, 232))
    sc.world = mundo
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 24
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = sc.render.resolution_y = int(os.environ.get('LADO', 480))
    sc.render.filepath = ruta
    bpy.ops.render.render(write_still=True)

os.makedirs(SALIDA, exist_ok=True)
for nombre, crear in (('oveja', oveja), ('oso', oso)):  # el león: leon_realista.py
    bpy.ops.wm.read_factory_settings(use_empty=True)
    crear()
    bpy.ops.export_scene.gltf(filepath=os.path.join(SALIDA, f'{nombre}.glb'), export_format='GLB', export_yup=True)
    if len(sys.argv) > 1:
        vista(os.path.join(sys.argv[1], f'{nombre}.png'))
