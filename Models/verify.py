import bpy as b
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=b.path.abspath('//Interceptor.glb') if b.data.filepath else __import__('os').path.abspath('Interceptor.glb'))
o=list(b.context.scene.objects); print('Verified objects',len(o),sum(len(a.data.polygons) for a in o if a.type=='MESH'))
