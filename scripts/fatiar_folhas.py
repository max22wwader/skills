# Fatia as folhas de assets/sheets/ pela grade visivel. Sem redimensionar: so recorte com alfa original.
import csv, os
from PIL import Image
SRC = '/home/user/skills/assets/sheets'
OUT = os.path.join(SRC, 'recortes')
PAD = 2

def cut(im, box):
    x0, y0, x1, y1 = box
    region = im.crop((max(0, x0 - PAD), max(0, y0 - PAD), min(im.width, x1 + PAD), min(im.height, y1 + PAD)))
    bb = region.getchannel('A').getbbox()
    return region.crop(bb) if bb else None, bb

def sheet(fname, folder, cells):
    # cells: lista de (nome, (x0,y0,x1,y1))
    im = Image.open(os.path.join(SRC, fname)).convert('RGBA')
    d = os.path.join(OUT, folder); os.makedirs(d, exist_ok=True)
    rows = []
    for name, box in cells:
        piece, bb = cut(im, box)
        if piece is None:
            continue
        piece.save(os.path.join(d, name + '.png'))
        rows.append([folder + '/' + name + '.png', fname, piece.width, piece.height])
    return rows

def rows_from(ys, xs_per_row, prefix):
    out = []
    for r, (y0, y1) in enumerate(ys):
        for c, (x0, x1) in enumerate(xs_per_row[r]):
            out.append((prefix(r, c), (x0, y0, x1, y1)))
    return out

manifest = []

# FERRAMENTAS: linha 1 = 9 ferramentas; linhas 2 e 3 = quadros de uso (3 de cada ferramenta, 4 ferramentas)
F = 'ferramentas_sheet.webp'
ferr_nomes = ['espada','machado','picareta','enxada','regador','foice','arco','martelo','vara']
L1 = [(41,157),(181,304),(330,441),(467,590),(610,733),(754,875),(897,1019),(1042,1163),(1186,1304)]
cells = [('ferr_'+n, (x0,168,x1,289)) for n,(x0,x1) in zip(ferr_nomes, L1)]
L2 = [(26,117),(130,224),(235,328),(357,437),(458,554),(565,653),(682,775),(791,880),(896,985),(1013,1098),(1116,1213),(1221,1316)]
L3 = [(26,120),(130,226),(247,311),(352,445),(457,556),(573,645),(686,777),(784,882),(892,985),(1015,1107),(1120,1199),(1229,1311)]
usos = ['machado','machado','machado','picareta','picareta','picareta','enxada','enxada','enxada','regador','regador','regador']
cells += [('uso_L2_%02d_%s' % (i+1, usos[i]), (x0,415,x1,511)) for i,(x0,x1) in enumerate(L2)]
cells += [('uso_L3_%02d_%s' % (i+1, usos[i]), (x0,522,x1,618)) for i,(x0,x1) in enumerate(L3)]
manifest += sheet(F, 'ferramentas', cells)

# MINERIOS: 5 linhas; linhas 1-4 = 2 materiais x 3 estados; linha 5 = aetherium (3 estados)
M = 'minerios_sheet.webp'
mat_pares = [('pedra','carvao'),('cobre','ferro'),('prata','ouro'),('esmeralda','cristal')]
ys = [(25,134),(176,285),(326,436),(471,591)]
xs = [(234,352),(386,504),(536,654),(689,806),(840,957),(991,1109)]
estados = ['intacto','danificado','fragmentos']
cells = []
for r,(y0,y1) in enumerate(ys):
    for c,(x0,x1) in enumerate(xs):
        mat = mat_pares[r][c//3]
        cells.append(('dep_%s_%s' % (mat, estados[c%3]), (x0,y0,x1,y1)))
ys5 = (622,742); xs5 = [(235,350),(387,502),(545,646)]
cells += [('dep_aetherium_%s' % estados[c], (x0,ys5[0],x1,ys5[1])) for c,(x0,x1) in enumerate(xs5)]
manifest += sheet(M, 'minerios', cells)

# CULTIVOS: 9 linhas x 6 estagios
C = 'cultivos_sheet.png'
culturas = ['trigo','milho','cenoura','batata','tomate','abobora','morango','repolho','ervas']
estagios = ['terra','semente','broto','jovem','adulta','colheita']
ys = [(6,78),(89,162),(175,245),(259,329),(343,414),(427,497),(511,581),(599,665),(676,749)]
xs = [(429,495),(513,578),(597,662),(681,746),(764,830),(847,915)]
cells = [('planta_%s_%d_%s' % (culturas[r], i, estagios[i]), (x0,y0,x1,y1))
         for r,(y0,y1) in enumerate(ys) for i,(x0,x1) in enumerate(xs)]
manifest += sheet(C, 'cultivos', cells)

# ANIMAIS: 8 linhas x 8 quadros (4 adulto, 3 filhote, 1 dormindo)
A = 'animais_sheet.webp'
especies = ['vaca','ovelha','galinha','porco','cabra','cavalo','pato','coelho']
ys = [(15,84),(111,179),(201,275),(307,364),(386,464),(480,560),(585,651),(674,739)]
xs_linha = [
 [(286,374),(384,473),(482,570),(580,667),(686,756),(779,849),(875,949),(968,1042)],
 [(291,371),(390,470),(488,569),(585,664),(693,755),(780,842),(884,949),(972,1039)],
 [(293,361),(398,457),(496,554),(595,650),(701,739),(796,835),(892,929),(988,1026)],
 [(288,369),(386,469),(483,566),(580,668),(689,752),(783,846),(880,944),(971,1041)],
 [(292,372),(391,472),(490,568),(588,662),(693,755),(779,843),(882,949),(973,1041)],
 [(287,374),(383,473),(482,569),(579,668),(685,755),(779,850),(873,951),(972,1045)],
 [(297,362),(395,461),(494,557),(593,653),(690,744),(786,841),(881,936),(978,1030)],
 [(299,357),(395,458),(488,561),(590,653),(692,745),(790,843),(884,937),(981,1036)],
]
nomes_q = ['adulto_01','adulto_02','adulto_03','adulto_04','filhote_01','filhote_02','filhote_03','dormindo']
cells = []
for r,(y0,y1) in enumerate(ys):
    for c,(x0,x1) in enumerate(xs_linha[r]):
        cells.append(('animal_%s_%s' % (especies[r], nomes_q[c]), (x0,y0,x1,y1)))
manifest += sheet(A, 'animais', cells)

# CONSTRUCOES: grupos visiveis por faixa (sem grade fixa)
B = 'construcoes_sheet.webp'
cells = []
g1 = [(53,347),(424,742),(799,1051),(1096,1289)]
g2 = [(46,200),(212,362),(398,630),(675,866),(901,1014),(1026,1167),(1194,1304)]
g3 = [(39,138),(146,276),(285,373),(380,484),(501,671),(700,888),(906,1145),(1175,1299)]
for lab,(y0,y1),gs in [('r1',(41,249),g1),('r2',(264,506),g2),('r3',(524,715),g3)]:
    for i,(x0,x1) in enumerate(gs):
        cells.append(('constr_%s_%02d' % (lab,i+1), (x0,y0,x1,y1)))
manifest += sheet(B, 'construcoes', cells)

with open(os.path.join(OUT, 'manifesto.csv'), 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['arquivo','folha_origem','largura','altura']); w.writerows(manifest)
print('recortes:', len(manifest))
