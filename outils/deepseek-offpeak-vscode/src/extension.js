'use strict';

const vscode = require('vscode');
const status = require('./status');

const SECTION = 'deepseekOffpeak';
const PEAK_BACKGROUND = 'deepseekOffpeak.peakBackground';
const OFF_PEAK_BACKGROUND = 'deepseekOffpeak.offPeakBackground';
const OUTPUT_CHANNEL_NAME = 'DeepSeek Heures Creuses';

/** Tarifs publics (USD par million de tokens) — api-docs.deepseek.com/quick_start/pricing */
const PRICES = [
  {
    model: 'deepseek-flash',
    peak: { cacheHit: 0.006, cacheMiss: 0.3, output: 1.2 },
    offPeak: { cacheHit: 0.003, cacheMiss: 0.15, output: 0.6 },
  },
  {
    model: 'deepseek-v4-pro',
    peak: { cacheHit: 0.044, cacheMiss: 1.32, output: 3.96 },
    offPeak: { cacheHit: 0.022, cacheMiss: 0.66, output: 1.98 },
  },
];

let statusBarItem;
let timer;
let lastState;
let output;

function readConfig() {
  const config = vscode.workspace.getConfiguration(SECTION);
  return {
    peakRanges: config.get('peakRanges', status.DEFAULT_PEAK_RANGES),
    weekdaysOnly: config.get('weekdaysOnly', true),
    holidays: config.get('holidays', []),
    showCountdown: config.get('showCountdown', true),
    refreshSeconds: Math.max(5, config.get('refreshSeconds', 20)),
    notifyOnPeak: config.get('notifyOnPeak', true),
    notifyOnOffPeak: config.get('notifyOnOffPeak', false),
  };
}

function evaluateNow(config) {
  return status.evaluate(new Date(), config);
}

function localTime(date) {
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function utcTime(date) {
  return date.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
}

function formatDelay(ms) {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${minutes} min`;
  }
  if (minutes === 0) {
    return `${hours} h`;
  }
  return `${hours} h ${String(minutes).padStart(2, '0')}`;
}

function shortDelay(ms) {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${minutes}m`;
  }
  return `${hours}h${String(minutes).padStart(2, '0')}`;
}

/** Convertit une minute de la journée UTC en libellé HH:MM dans le fuseau local courant. */
function utcMinuteToLocalLabel(minuteOfDay) {
  const offsetMinutes = -new Date().getTimezoneOffset();
  const localMinute =
    ((minuteOfDay + offsetMinutes) % status.MINUTES_PER_DAY + status.MINUTES_PER_DAY) %
    status.MINUTES_PER_DAY;
  const hours = Math.floor(localMinute / 60);
  const minutes = localMinute % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function localPeakWindows(config) {
  const options = status.normalizeOptions(config);
  return options.ranges.map(
    (range) =>
      `${utcMinuteToLocalLabel(range.start)}–${utcMinuteToLocalLabel(
        range.end % status.MINUTES_PER_DAY
      )}`
  );
}

function statusText(info, config) {
  const delay =
    info.next && config.showCountdown
      ? ` · ${shortDelay(info.next.at.getTime() - info.at.getTime())}`
      : '';
  if (info.peak) {
    return `$(flame) DeepSeek POINTE${delay}`;
  }
  return `$(zap) DeepSeek CREUX −50 %${delay}`;
}

function buildTooltip(info, config) {
  const tooltip = new vscode.MarkdownString();
  tooltip.isTrusted = false;
  tooltip.supportThemeIcons = true;

  if (info.peak) {
    tooltip.appendMarkdown('#### $(flame) Heures de **pointe** — tarif plein\n\n');
  } else {
    tooltip.appendMarkdown('#### $(zap) Heures **creuses** — tarif −50 %\n\n');
  }

  tooltip.appendMarkdown(
    `- Maintenant : **${localTime(info.at)}** (heure locale) / ${utcTime(info.at)} UTC\n`
  );
  tooltip.appendMarkdown(`- Créneaux de pointe (UTC) : \`${info.ranges.join('` · `')}\`\n`);
  tooltip.appendMarkdown(`- Soit en heure locale : ${localPeakWindows(config).join(' · ')}\n`);
  if (info.weekdaysOnly) {
    tooltip.appendMarkdown('- Du lundi au vendredi uniquement (hors fériés chinois)\n');
  }

  if (info.next) {
    const goingToOffPeak = info.next.to === status.OFF_PEAK;
    const label = goingToOffPeak
      ? 'Fin de la pointe'
      : 'Début de la prochaine pointe';
    tooltip.appendMarkdown(
      `\n**${label}** dans **${formatDelay(info.next.at.getTime() - info.at.getTime())}** ` +
        `(${localTime(info.next.at)}).\n`
    );
  }
  tooltip.appendMarkdown('\n---\n');
  tooltip.appendMarkdown('Tarifs USD / 1M tokens — `creux` → `pointe`\n\n');
  PRICES.forEach((price) => {
    tooltip.appendMarkdown(
      `- \`${price.model}\` : entrée ${price.offPeak.cacheMiss} → ${price.peak.cacheMiss} · ` +
        `sortie ${price.offPeak.output} → ${price.peak.output}\n`
    );
  });
  tooltip.appendMarkdown('\n_Cliquer pour ouvrir le détail et les réglages._');
  return tooltip;
}

function render() {
  const config = readConfig();
  const info = evaluateNow(config);

  statusBarItem.text = statusText(info, config);
  statusBarItem.tooltip = buildTooltip(info, config);
  statusBarItem.backgroundColor = new vscode.ThemeColor(
    info.peak ? PEAK_BACKGROUND : OFF_PEAK_BACKGROUND
  );
  statusBarItem.accessibilityInformation = {
    label: info.peak
      ? 'DeepSeek API en heures de pointe, tarif plein'
      : 'DeepSeek API en heures creuses, tarif moins cinquante pour cent',
  };

  handleTransitions(info, config);
  lastState = info.state;
  return info;
}

function handleTransitions(info, config) {
  if (!lastState) {
    return;
  }
  if (info.state === lastState) {
    return;
  }
  if (info.peak && config.notifyOnPeak) {
    vscode.window
      .showWarningMessage(
        `DeepSeek API : début des heures de pointe (${utcTime(info.at)} UTC). Le tarif double — ` +
          'reportez les traitements lourds après la pointe.',
        'Voir le détail'
      )
      .then((choice) => {
        if (choice) {
          vscode.commands.executeCommand('deepseekOffpeak.showDetails');
        }
      });
  }
  if (!info.peak && config.notifyOnOffPeak) {
    vscode.window.showInformationMessage(
      `DeepSeek API : heures creuses (−50 %) jusqu'à ${localTime(info.next ? info.next.at : info.at)}.`
    );
  }
}

function schedule() {
  if (timer) {
    clearTimeout(timer);
    timer = undefined;
  }
  const config = readConfig();
  const now = new Date();
  const info = status.evaluate(now, config);
  let delay = config.refreshSeconds * 1000;
  if (info.next) {
    const untilTransition = info.next.at.getTime() - now.getTime() + 1000;
    delay = Math.min(delay, Math.max(1000, untilTransition));
  }
  timer = setTimeout(() => {
    render();
    schedule();
  }, delay);
}

function detailsMarkdown(info, config) {
  const lines = [];
  lines.push('# DeepSeek API — heures creuses');
  lines.push('');
  lines.push(`État actuel : **${info.peak ? 'POINTE (tarif plein)' : 'CREUX (−50 %)'}**`);
  lines.push('');
  lines.push(`- Heure locale : ${localTime(info.at)}`);
  lines.push(`- Heure UTC : ${utcTime(info.at)}`);
  if (info.next) {
    lines.push(
      `- Prochain changement : **${localTime(info.next.at)}** (dans ${formatDelay(
        info.next.at.getTime() - info.at.getTime()
      )}) → ${info.next.to === status.OFF_PEAK ? 'creux' : 'pointe'}`
    );
  }
  lines.push('');
  lines.push('## Créneaux');
  lines.push('');
  lines.push('| Statut | UTC | Heure locale |');
  lines.push('| --- | --- | --- |');
  status
    .normalizeOptions(config)
    .ranges.forEach((range) => {
      const start = utcMinuteToLocalLabel(range.start);
      const end = utcMinuteToLocalLabel(range.end % status.MINUTES_PER_DAY);
      lines.push(`| 🔴 Pointe | ${range.spec} | ${start}–${end} |`);
    });
  lines.push('| 🟢 Creux | toutes les autres heures | toutes les autres heures |');
  lines.push('');
  lines.push(
    '_Règle : pointe du lundi au vendredi, hors jours fériés chinois ; week-ends et fériés chinois entièrement en creux._'
  );
  lines.push('');
  lines.push('## Tarifs (USD / 1M tokens)');
  lines.push('');
  lines.push('| Modèle | | Entrée cache hit | Entrée cache miss | Sortie |');
  lines.push('| --- | --- | --- | --- | --- |');
  PRICES.forEach((price) => {
    lines.push(
      `| \`${price.model}\` | creux | ${price.offPeak.cacheHit} | ${price.offPeak.cacheMiss} | ${price.offPeak.output} |`
    );
    lines.push(
      `| \`${price.model}\` | pointe | ${price.peak.cacheHit} | ${price.peak.cacheMiss} | ${price.peak.output} |`
    );
  });
  lines.push('');
  lines.push('## Réglages');
  lines.push('');
  lines.push('- `deepseekOffpeak.peakRanges` : créneaux de pointe en UTC (défaut `01:00-04:00`, `06:00-10:00`).');
  lines.push('- `deepseekOffpeak.holidays` : jours fériés chinois `AAAA-MM-JJ` (aucun par défaut).');
  lines.push('- `deepseekOffpeak.showCountdown` : afficher le compte à rebours dans la barre d’état.');
  lines.push('- `deepseekOffpeak.notifyOnPeak` : alerte à l’entrée en heures de pointe.');
  lines.push('');
  lines.push(
    '_Source : api-docs.deepseek.com/quick_start/pricing — les tarifs et créneaux peuvent évoluer._'
  );
  return lines.join('\n');
}

async function showDetails() {
  const config = readConfig();
  const info = evaluateNow(config);
  const document = await vscode.workspace.openTextDocument({
    language: 'markdown',
    content: detailsMarkdown(info, config),
  });
  await vscode.window.showTextDocument(document, { preview: true });
}

function activate(context) {
  output = vscode.window.createOutputChannel(OUTPUT_CHANNEL_NAME);

  statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Right,
    90
  );
  statusBarItem.name = 'DeepSeek API';
  statusBarItem.command = 'deepseekOffpeak.showDetails';
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  context.subscriptions.push(
    vscode.commands.registerCommand('deepseekOffpeak.showDetails', showDetails),
    vscode.commands.registerCommand('deepseekOffpeak.refresh', () => {
      render();
      schedule();
    }),
    vscode.commands.registerCommand('deepseekOffpeak.logStatus', () => {
      const info = render();
      output.appendLine(
        `${new Date().toISOString()} — ${info.peak ? 'POINTE' : 'CREUX'}` +
          (info.next ? ` — prochain changement : ${info.next.at.toISOString()}` : '')
      );
      output.show(true);
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration(SECTION)) {
        render();
        schedule();
      }
    })
  );

  render();
  schedule();

  context.subscriptions.push({
    dispose() {
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
      if (output) {
        output.dispose();
      }
    },
  });
}

function deactivate() {
  if (timer) {
    clearTimeout(timer);
    timer = undefined;
  }
}

module.exports = { activate, deactivate };
