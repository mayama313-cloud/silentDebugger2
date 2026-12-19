# PALE ORBIT　効果音の出典と加工

[聴き比べを開く](../docs/sound-check.html)　／　[ゲームの説明](../README.md)

## 効果音

`audio/` 内の編集済み WAV のうち、下表は配布元で [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.ja) と明示された音源から作成しました。番号は下の入手経路に対応します。一部の録音は配布元が公開するクレジットと素材一覧でライセンスの表示を確認しています。

必要な区間を切り出し、モノラル化、イコライザー、音量調整、フェードを施しました。連続音はループ用に前後をクロスフェードしています。再生時には実銃の近接音、作動音、遠距離の反響を分け、着弾や薬莢をその場の条件に応じて重ねます。架空の生き物の声には複数の動物の声と金属音を使い、時間とともに再生速度を変えています。

| ファイル名（拡張子を除く） | 元の素材 | 制作者・識別番号 | 経路 |
|---|---|---|---|
| `rifle0` `rifle1` `rifle2` `rifle3` | [Rifle Gun Shot AK47. close recording in a shooting range.](https://freesound.org/people/felix.blume/sounds/136399/) | felix.blume | 1 |
| `slide0` `slide1` `slide2` `slide3` | [Pump Action Shotgun Reload](https://freesound.org/people/AugustSandberg/sounds/508746/) | AugustSandberg | 1 |
| `shoe0` `shoe1` `shoe2` `shoe3` | [Footsteps, Shoe on Concrete](https://bigsoundbank.com/footsteps-shoe-on-concrete-s0514.html) | Joseph Sardin / BigSoundBank | 2 |
| `deck0` `deck1` `deck2` `deck3` | [Footsteps on Metal](https://freesound.org/people/IENBA/sounds/698697/) | IENBA | 1 |
| `snap0` `snap1` `snap2` `body0` `body1` `return` `report` | [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library) | Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney | 2 |
| `mag` | [Magazine removal](https://freesound.org/s/719243/) | Freesound #719243 | 3 |
| `latch` `clip` `fabric` | [RPG Audio](https://kenney.nl/assets/rpg-audio) | Kenney | 4 |
| `bolt` | [Rifle bolt cocking](https://freesound.org/s/107793/) | Freesound #107793 | 3 |
| `rack` | [Metal tube rod slide](https://freesound.org/s/817931/) | Freesound #817931 | 3 |
| `belt` | [Metallic / mechanical sound](https://freesound.org/s/505669/) | Breviceps | 3 |
| `case` `crack` `shell` `flesh` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack) | artisticdude | 4 |
| `ring` | [Light Metal Chain Shake](https://freesound.org/people/loganzsound/sounds/874471/) | loganzsound | 1 |
| `scrape` | [Metal Chain Dragging across Messy Floor.wav](https://freesound.org/people/VeronicaStratton/sounds/388489/) | VeronicaStratton | 1 |
| `plate` `sheet` `weight` | [Impact Sounds](https://kenney.nl/assets/impact-sounds) | Kenney | 4 |
| `slam` | [Door Smash 1](https://freesound.org/people/qubodup/sounds/218890/) | qubodup | 1 |
| `duct` | [rattley tram doors.wav](https://freesound.org/people/BeeProductive/sounds/395625/) | BeeProductive | 1 |
| `piston` `motor` | [hydraulics.wav](https://freesound.org/people/nuckan/sounds/212941/) | nuckan | 1 |
| `pressure` | [air_brakes_loud_fade_out.wav](https://freesound.org/people/rabbydaw/sounds/504865/) | rabbydaw | 1 |
| `ratchet` | [freewheel.wav](https://freesound.org/people/stib/sounds/494328/) | stib | 1 |
| `fan` | [table fan.wav](https://freesound.org/people/Cambra/sounds/102710/) | Cambra | 1 |
| `turbine` | [Tank Tread](https://freesound.org/people/77Pacer/sounds/425271/) | 77Pacer | 1 |
| `jet` | [CAS Missile Launching](https://freesound.org/s/398213/) | morganpurkis | 3 |
| `blast` | [Cannon explosion](https://freesound.org/s/621003/) | Freesound #621003 | 3 |
| `pressureWave` | [Cannon Fires, Take 3, Quarter Speed, Debris](https://freesound.org/people/CHallSmith/sounds/870746/) | CHallSmith | 1 |
| `wet` | [Impact burst](https://freesound.org/s/641046/) | Freesound #641046 | 3 |
| `hiss` | [Goose Hiss](https://freesound.org/people/el_boss/sounds/740195/) | el_boss | 1 |
| `cry` | [Piglet_Squeal_01.flac](https://freesound.org/people/wwstudioswastaken/sounds/618483/) | wwstudioswastaken | 1 |
| `sniff` | [A dog groaning, moaning, sniffing, panting and grunting.](https://freesound.org/people/felix.blume/sounds/137981/) | felix.blume | 1 |
| `roar` | [Lions screaming during the night](https://freesound.org/people/felix.blume/sounds/405211/) | felix.blume | 1 |
| `growl` | [Grizzly Bear growl eating](https://freesound.org/people/Nivatius/sounds/519599/) | National Park Service (recording), Nivatius (edit) | 1 |
| `whine` | [Kitten Hiss and Growl](https://freesound.org/people/TheWoodlandNomad/sounds/363103/) | TheWoodlandNomad | 1 |

## 残響

[Conner の Impulse Response Library](https://github.com/johnmatter/ir-library) の下記3点を使っています。利用条件は [MIT ライセンス](IR-LICENSE.txt) です。ライセンス全文を分割版の JavaScript と単体版 HTML に収録しました。元のステレオ録音から直接音を抑え、帯域を整えて末尾をフェードし、32 kHz に変換しました。ゲーム内では実際のオーディオ出力のサンプルレートに合わせ、区画に応じて混ぜています。

| ファイル | 元の録音 | 主な用途 |
|---|---|---|
| `passage.wav` | Bunker 1 Entry Near | 通路、研究室 |
| `hold.wav` | OCCC Freight Elevator | リフト、機械室 |
| `bay.wav` | Firenze Parking Garage | 貨物庫、船橋 |

## 入手経路

1. [LuminaBench/lumina-sfx の素材情報](https://github.com/LuminaBench/lumina-sfx/blob/HEAD/sources/recordings.json)
2. [yegors/hard-lines の素材情報](https://github.com/yegors/hard-lines/blob/HEAD/public/audio/README.md)
3. [originalbeam/tiki-tiki-amogus-fps の素材情報](https://github.com/originalbeam/tiki-tiki-amogus-fps/blob/HEAD/sounds/real/CREDITS_CC0.txt)
4. [Mcamento8/open-game-sfx-index の素材情報](https://github.com/Mcamento8/open-game-sfx-index/blob/HEAD/SOURCES.md)
5. [johnmatter/ir-library の素材情報](https://github.com/johnmatter/ir-library/blob/HEAD/License.md)

上記から使用したのは音声データです。音の組み合わせと音響処理はこのゲーム用に実装しています。

## 比較音声

[比較用 WAV](../docs/audio-comparison.wav) は旧版と新版に同じイベントを送って Edge の OfflineAudioContext で出力したステレオ音声です。足音、射撃、弾倉交換、襲撃の順に、各13秒で収録しました。BGM を切り、各区間の左右全体の実効値を −22.5 dBFS に揃えています。知覚上の音量やピーク値は音色とタイミングに応じて異なります。

