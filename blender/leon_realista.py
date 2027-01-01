"""Genera public/modelos/leon.glb con anatomía y melena detalladas.
Uso: python blender/leon_realista.py [carpeta_vistas]"""
import math, os, random, sys
import bpy, bmesh
from mathutils import Vector, Matrix, noise

AQUI = os.path.dirname(os.path.abspath(__file__))
# Reutiliza las funciones de animales.py sin ejecutar su exportación.
exec(open(os.path.join(AQUI, 'animales.py')).read().split('os.makedirs(SALIDA')[0])
random.seed(11)

def cadena(puntos, pasos=6):
    # puntos: [(x, y, z, radio)] -> esferas encadenadas (músculos que se afinan)
    out = []
    for a, b in zip(puntos, puntos[1:]):
        for i in range(pasos + 1):
            t = i / pasos
            p = [a[k] + (b[k] - a[k]) * t for k in range(4)]
            out.append(bola(p[:3], (p[3],) * 3, sub=2))
    return out

def mat_pelo():
    m = material('pelo', (255, 255, 255))
    nodo = m.node_tree.nodes.new('ShaderNodeVertexColor')
    nodo.layer_name = 'Col'
    m.node_tree.links.new(nodo.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return m

def pintar(o, color, grano=0.16):
    me = o.data
    capa = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    bpy.context.view_layer.update()
    for i, v in enumerate(me.vertices):
        p = o.matrix_world @ v.co  # coordenadas del mundo, no del objeto
        n = noise.noise(p * 14) * grano + noise.noise(p * 4) * grano * 0.6
        capa.data[i].color = lineal([max(0, min(255, c * (1 + n))) for c in color(p)])
    me.color_attributes.active_color = capa

def mezcla(a, b, t):
    t = max(0, min(1, t))
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]

LOMO, VIENTRE = (184, 132, 68), (226, 199, 150)

def suavizar(o, veces=6):
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('s', 'SMOOTH')
    m.factor, m.iterations = 0.6, veces
    bpy.ops.object.modifier_apply(modifier='s')

def malla(nombre, verts, caras, colores, mat, padre=None):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(verts, [], caras)
    me.materials.append(mat)
    capa = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(colores):
        capa.data[i].color = lineal([max(0, min(255, v)) for v in c])
    me.color_attributes.active_color = capa
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    if padre:
        o.parent = padre
        o.matrix_parent_inverse = padre.matrix_world.inverted()
    return o

def pelaje(o, color, n, largo, mat, excluir=None, padre=None):
    # Pelos cortos (un triángulo cada uno) peinados hacia atrás y abajo.
    bpy.context.view_layer.update()
    me, mw = o.data, o.matrix_world
    nm = mw.to_3x3().normalized()
    me.calc_loop_triangles()
    tris = me.loop_triangles
    elegidos = random.choices(range(len(tris)), weights=[t.area for t in tris], k=n)
    verts, caras, colores = [], [], []
    for k in elegidos:
        t = tris[k]
        a, b, c = (mw @ me.vertices[i].co for i in t.vertices)
        u, v = random.random(), random.random()
        if u + v > 1:
            u, v = 1 - u, 1 - v
        p = a + (b - a) * u + (c - a) * v
        if excluir and excluir(p):
            continue
        norm = (nm @ t.normal).normalized()
        flujo = Vector((0, 0.7, -0.7))
        flujo -= norm * flujo.dot(norm)
        if flujo.length < 0.1:
            flujo = norm.orthogonal()
        flujo.normalize()
        lado = norm.cross(flujo).normalized() * largo * 0.13
        punta = p + flujo * largo * random.uniform(0.7, 1.3) + norm * largo * 0.3
        i = len(verts)
        verts += [p - lado, p + lado, punta]
        caras.append((i, i + 1, i + 2))
        base = color(p)
        tono = random.uniform(0.86, 1.14)
        colores += [[x * tono * 0.92 for x in base]] * 2 + [[x * tono * 1.14 for x in base]]
    malla('pelo_' + o.name, verts, caras, colores, mat, padre)

def leon_real():
    pelo = mat_pelo()
    torso = cadena([(0, -0.42, 1.08, 0.36), (0, -0.1, 1.06, 0.33), (0, 0.3, 1.04, 0.28), (0, 0.68, 1.08, 0.31)], 8)
    torso += cadena([(0, -0.38, 1.2, 0.27), (0, -0.62, 1.4, 0.22), (0, -0.82, 1.5, 0.2)])
    torso += [bola((s * 0.17, -0.4, 1.12), (0.19, 0.26, 0.3)) for s in (-1, 1)]
    torso += [bola((s * 0.17, 0.62, 1.08), (0.18, 0.27, 0.28)) for s in (-1, 1)]
    cuerpo = unir(torso, 'cuerpo', pelo, voxel=0.022, caras=9000)
    suavizar(cuerpo, 10)
    c_cuerpo = lambda c: mezcla(VIENTRE, LOMO, (c.z - 0.75) / 0.3)
    pintar(cuerpo, c_cuerpo)
    pelaje(cuerpo, c_cuerpo, 5000, 0.065, pelo)

    cara = [bola((0, -0.95, 1.58), (0.215, 0.2, 0.2))]
    cara += cadena([(0, -1.02, 1.55, 0.15), (0, -1.24, 1.47, 0.1)])
    cara += [bola((s * 0.07, -1.27, 1.43), (0.085, 0.08, 0.068), sub=2) for s in (-1, 1)]
    cara += [bola((0, -1.18, 1.37), (0.08, 0.1, 0.055), sub=2)]
    cara += [bola((s * 0.12, -1.04, 1.64), (0.085, 0.07, 0.05), sub=2) for s in (-1, 1)]
    cabeza = unir(cara, 'cabeza', pelo, voxel=0.012, caras=7000)
    suavizar(cabeza, 5)
    def c_cara(c):
        base = mezcla(LOMO, VIENTRE, max((-c.y - 1.19) / 0.08, (1.45 - c.z) / 0.06))
        # Puente de la nariz más oscuro y "lágrimas" bajo los ojos.
        if abs(c.x) < 0.05 and -1.3 < c.y < -1.08 and c.z > 1.5:
            base = mezcla(base, (140, 95, 52), 0.7)
        lagrima = Vector((abs(c.x) - 0.085, c.y + 1.14, c.z - 1.545)).length
        return mezcla((80, 48, 28), base, (lagrima - 0.018) / 0.035)
    pintar(cabeza, c_cara, 0.08)
    pelaje(cabeza, c_cara, 2600, 0.026, pelo, lambda p: p.y < -1.3 or (abs(abs(p.x) - 0.105) < 0.055 and abs(p.z - 1.6) < 0.045 and p.y < -1.05))
    # Bigotes y sus puntos de raíz.
    v, f_, col = [], [], []
    for s_ in (-1, 1):
        for j in range(14):
            raiz = Vector((s_ * random.uniform(0.07, 0.135), random.uniform(-1.325, -1.29), random.uniform(1.41, 1.47)))
            punta = raiz + Vector((s_ * random.uniform(0.13, 0.22), random.uniform(0.0, 0.08), random.uniform(-0.09, 0.02)))
            i = len(v)
            v += [raiz + Vector((0, 0, 0.0035)), raiz - Vector((0, 0, 0.0035)), punta]
            f_.append((i, i + 1, i + 2))
            col += [(245, 238, 220)] * 3
    malla('bigotes', v, f_, col, pelo)

    negro = material('negro', (38, 24, 18))
    unir([bola((0, -1.335, 1.485), (0.062, 0.035, 0.035), sub=2), bola((0, -1.335, 1.455), (0.025, 0.028, 0.03), sub=2)], 'nariz', negro, voxel=0.012)
    unir(cadena([(-0.085, -1.27, 1.385, 0.01), (0, -1.33, 1.405, 0.01), (0.085, -1.27, 1.385, 0.01)]), 'boca', negro, voxel=0.008, caras=200)
    ambar = material('ambar', (214, 140, 20))
    for s in (-1, 1):
        unir([bola((s * 0.105, -1.115, 1.6), (0.036, 0.022, 0.024), (0, s * -0.2, 0), 2)], 'ojo', ambar)
        unir([bola((s * 0.105, -1.138, 1.6), (0.012, 0.006, 0.019), sub=1)], 'pupila', negro)
        unir(cadena([(s * 0.07, -1.13, 1.624, 0.007), (s * 0.145, -1.105, 1.632, 0.005)]), 'parpado', negro, voxel=0.007, caras=120)
        oreja = unir([bola((s * 0.19, -0.9, 1.8), (0.08, 0.04, 0.095), (0, s * 0.35, 0))], 'oreja', pelo)
        pintar(oreja, lambda c: LOMO)
        pelaje(oreja, lambda c: LOMO, 250, 0.03, pelo)
        dentro = unir([bola((s * 0.19, -0.935, 1.8), (0.047, 0.018, 0.062), (0, s * 0.35, 0), 2)], 'oreja_in', pelo)
        pintar(dentro, lambda c: (92, 60, 44))

    # Melena: mechas curvas, oscuras en la raíz y claras en la punta.
    v, f_, col = [], [], []
    zonas = [  # centro, radios, cantidad, largo, ancho
        (Vector((0, -0.74, 1.47)), Vector((0.27, 0.21, 0.31)), 3400, 0.27, 0.0105),
        (Vector((0, -0.48, 1.23)), Vector((0.34, 0.3, 0.37)), 3000, 0.26, 0.011),
        (Vector((0, -0.5, 0.94)), Vector((0.2, 0.26, 0.16)), 800, 0.2, 0.009),
    ]
    for centro, radios, n, largo, ancho in zonas:
        for _ in range(n):
            d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized()
            base = centro + Vector((d.x * radios.x, d.y * radios.y, d.z * radios.z))
            if base.y < -0.88 and abs(base.x) < 0.22 and 1.32 < base.z < 1.76:
                continue  # deja la cara libre
            onda = Vector((noise.noise(base * 5), 0, noise.noise(base * 5 + Vector((9, 2, 4)))))
            rumbo = (d * 0.55 + Vector((0, 0.6, -0.6)) + onda * 0.8).normalized()
            l = largo * random.uniform(0.6, 1.4)
            medio = base + rumbo * l * 0.55 + d * l * 0.18
            punta = base + rumbo * l + Vector((0, 0, -l * 0.28))
            lado = rumbo.cross(d)
            if lado.length < 0.05:
                lado = rumbo.orthogonal()
            lado = lado.normalized() * ancho
            claro = (base.z - 1.0) / 0.75 - max(0, base.y + 0.6) * 0.9 + random.uniform(-0.3, 0.3)
            tono = mezcla((76, 40, 18), (178, 116, 48), claro)
            k = len(v)
            v += [base - lado, base + lado, medio - lado * 0.7, medio + lado * 0.7, punta]
            f_ += [(k, k + 1, k + 3, k + 2), (k + 2, k + 3, k + 4)]
            col += [[x * 0.65 for x in tono]] * 2 + [tono] * 2 + [[x * 1.4 for x in tono]]
    malla('melena', v, f_, col, pelo)

    cola = unir(cadena([(0, 0.92, 1.14, 0.06), (0, 1.15, 0.85, 0.045), (0, 1.32, 0.68, 0.04), (0, 1.52, 0.76, 0.035)], 8), 'cola', pelo, voxel=0.018, caras=600)
    pintar(cola, lambda c: LOMO)
    pelaje(cola, lambda c: LOMO, 700, 0.04, pelo)
    borla = unir(cadena([(0, 1.5, 0.75, 0.045), (0, 1.62, 0.86, 0.08), (0, 1.7, 0.98, 0.02)]), 'borla', pelo, voxel=0.018, caras=500)
    pintar(borla, lambda c: (92, 52, 24), 0.35)
    pelaje(borla, lambda c: (84, 46, 20), 500, 0.09, pelo)

    for i, (s, trasera) in enumerate([(-1, False), (1, False), (-1, True), (1, True)]):
        x = s * 0.22
        if trasera:
            pts = [(x, 0.66, 1.06, 0.19), (x, 0.56, 0.74, 0.12), (x, 0.82, 0.45, 0.072), (x, 0.74, 0.12, 0.062)]
        else:
            pts = [(x, -0.4, 1.04, 0.15), (x, -0.36, 0.68, 0.095), (x, -0.44, 0.3, 0.072), (x, -0.47, 0.11, 0.07)]
        y = pts[-1][1]
        partes = cadena(pts) + [bola((x, y - 0.07, 0.075), (0.105, 0.14, 0.072), sub=2)]
        partes += [bola((x + k * 0.052, y - 0.18, 0.052), (0.035, 0.05, 0.045), sub=2) for k in (-1.1, 0, 1.1)]
        pata = unir(partes, f'pata{i}', pelo, voxel=0.013, caras=3200)
        suavizar(pata, 6)
        c_pata = lambda c: mezcla(VIENTRE, LOMO, (c.z - 0.1) / 0.5)
        pintar(pata, c_pata)
        pivote(pata, (x, pts[0][1], pts[0][2]))
        pelaje(pata, c_pata, 900, 0.035, pelo, padre=pata)

bpy.ops.wm.read_factory_settings(use_empty=True)
leon_real()
bpy.context.view_layer.update()
sueltos = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.parent and not o.name.startswith('pata') and o.data.materials[0].name == 'pelo']
bpy.ops.object.select_all(action='DESELECT')
for o in sueltos:
    o.select_set(True)
bpy.context.view_layer.objects.active = sueltos[0]
bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath=os.path.join(SALIDA, 'leon.glb'), export_format='GLB', export_yup=True)
if len(sys.argv) > 1:
    ver = vista
    import mathutils
    relleno = bpy.data.objects.new('relleno', bpy.data.lights.new('relleno', 'SUN'))
    relleno.data.energy, relleno.rotation_euler = 1.2, (math.radians(70), 0, math.radians(-60))
    bpy.context.scene.collection.objects.link(relleno)
    ver(os.path.join(sys.argv[1], 'real.png'))
