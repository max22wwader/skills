# Sistema de audio - Aethelgard

Todo o audio padrao e **sintetizado em tempo real** (WebAudio), original, sem gravacoes. Barramentos: geral, musica, efeitos, ambientacao, personagens/criaturas (volume e mudo salvos em `SAVE.aud`). Menu: Pausa > AUDIO, ou botao AUDIO na tela inicial.

## Musica dinamica (fade de 1-3 s, so uma trilha por vez)
menu, hub, trama, selva, gelo, deserto, masmorra, combat, prep (antes do chefe), special (sala do tesouro), boss_<reino>. Jingles: win, lose, stinger.
No mundo aberto a trilha acompanha a regiao (Encosta=trama, Pantano=selva, Aurora=gelo). Calmas tem pausas de silencio.

## Efeitos (IDs aceitos para arquivos)
Passos: step_grass step_snow step_sand step_stone step_wood step_water. Armas: sw_sword sw_dagger sw_axe sw_spear bow gun. Impactos: im_phys im_fire im_ice im_elec im_poison im_arcane im_dark. Magias: sp_fire sp_ice sp_elec sp_poison sp_arcane sp_dark sp_water sp_wind sp_rock sp_light sp_nature. Interface: talk buy sell bag stash forge quest unlock equip door portal cave rare ping win lose stinger.
Criaturas: `voice_<tipo>_<atk|dmg|die|move>` (tipos: rata goblin orc esqueleto garg diabrete treant javali lobo urso cervo besta golem cultista boss).

## Adicionar seus proprios audios
Arraste os arquivos para a janela do jogo. Nome: `categoria_id.ext` (categorias: music, sfx, amb, voice; ext: ogg mp3 wav m4a flac aac).
Exemplos: `music_hub.ogg`, `music_boss_gelo.ogg`, `sfx_forge.wav`, `sfx_sw_sword.wav`, `voice_orc_die.ogg`.
Os arquivos ficam no navegador (IndexedDB), nao sao alterados e tem prioridade sobre o som gerado. Botao LIMPAR ARQ. remove todos.

## Otimizacao
Maximo ~28 sons simultaneos, intervalo minimo por tipo de som (sem duplicatas), atenuacao e pan por distancia nos sons de criaturas/impactos, um unico buffer de ruido e um reverb compartilhados.
