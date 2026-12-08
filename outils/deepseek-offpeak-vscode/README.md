# DeepSeek Heures Creuses

Extension VS Code qui affiche en permanence, dans la barre d'état, si l'**API DeepSeek** est facturée au tarif plein ou au tarif réduit.

| Couleur | Signification |
| --- | --- |
| 🟢 **vert** — `DeepSeek CREUX −50 %` | heures creuses : tarif moitié prix |
| 🔴 **rouge** — `DeepSeek POINTE` | heures de pointe : tarif plein |

Le compte à rebours indique le temps restant avant le prochain changement de tarif (`2h14`). Un clic sur l'indicateur ouvre le détail (créneaux, conversion en heure locale, tarifs, réglages).

## Règle appliquée

Source : `api-docs.deepseek.com/quick_start/pricing`.

- **Pointe** : `01:00–04:00` et `06:00–10:00` **UTC**, du lundi au vendredi, hors jours fériés chinois.
- **Creux** : toutes les autres heures, dont les week-ends et les jours fériés chinois (tarif −50 %).

À Kinshasa (UTC+1, sans heure d'été) :

| Statut | UTC | Heure locale |
| --- | --- | --- |
| 🔴 Pointe | 01:00–04:00 | 02:00–05:00 |
| 🟢 Creux | 04:00–06:00 | 05:00–07:00 |
| 🔴 Pointe | 06:00–10:00 | 07:00–10:00 |
| 🟢 Creux | 10:00–01:00 | 11:00–02:00 |

## Installation

Depuis le `.vsix` généré :

```powershell
code --install-extension deepseek-offpeak-1.0.0.vsix
```

Puis recharger la fenêtre VS Code (`Ctrl+Shift+P` → *Developer: Reload Window*).

Pour développer / déboguer : ouvrir ce dossier dans VS Code et lancer `F5` ("Run Extension").

## Réglages

| Réglage | Défaut | Rôle |
| --- | --- | --- |
| `deepseekOffpeak.peakRanges` | `["01:00-04:00","06:00-10:00"]` | créneaux de pointe **en UTC** |
| `deepseekOffpeak.weekdaysOnly` | `true` | pointe du lundi au vendredi seulement |
| `deepseekOffpeak.holidays` | `[]` | jours fériés chinois `AAAA-MM-JJ` (creux toute la journée) |
| `deepseekOffpeak.showCountdown` | `true` | compte à rebours dans la barre d'état |
| `deepseekOffpeak.refreshSeconds` | `20` | fréquence de rafraîchissement |
| `deepseekOffpeak.notifyOnPeak` | `true` | alerte à l'entrée en pointe |
| `deepseekOffpeak.notifyOnOffPeak` | `false` | notification au retour en creux |

### Couleurs

Les couleurs sont des couleurs de thème (`contributes.colors`), donc surchargeables sans toucher au code :

```json
"workbench.colorCustomizations": {
  "deepseekOffpeak.offPeakBackground": "#15803d",
  "deepseekOffpeak.peakBackground": "#b91c1c"
}
```

### Jours fériés chinois

À renseigner à la main quand le calendrier officiel est publié (les fériés chinois basculent la journée entière en creux) :

```json
"deepseekOffpeak.holidays": ["2027-01-01", "2027-02-06"]
```

## Commandes

- `DeepSeek: Afficher le detail des heures creuses`
- `DeepSeek: Rafraichir l'indicateur`
- `DeepSeek: Journaliser l'etat courant` (canal *DeepSeek Heures Creuses*)

## Tests

```powershell
node test/status.test.js
```

## Limites

- L'extension n'intercepte pas les appels API : elle **signale**, elle ne bloque pas. Pour bloquer réellement, lancer les traitements lourds via un script qui vérifie l'état (voir `outils/`).
- Les tarifs et créneaux peuvent évoluer : vérifier la page officielle de temps en temps, puis ajuster `peakRanges` et les constantes `PRICES` de `src/extension.js`.

## Bloquer réellement (scripts Python)

Le garde-fou CLI `outils/deepseek_offpeak.py` applique les mêmes règles :

```powershell
python outils/deepseek_offpeak.py status                         # état détaillé
python outils/deepseek_offpeak.py check                          # code 0 = creux, 2 = pointe
python outils/deepseek_offpeak.py run -- python outils/build_docs.py        # refuse en pointe
python outils/deepseek_offpeak.py run --wait -- python outils/build_docs.py # attend le creux
```

Tests : `python outils/test_deepseek_offpeak.py`.
