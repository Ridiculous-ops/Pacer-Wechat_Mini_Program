// Generated from packages/core/ai-coach.js. Run npm run sync:mini.
const model = require('./model');
const companion = require('./companion');
const physique = require('./physique');

const SPORT_TIPS = {
  walk: {
    warmup: '前 2 分钟用自然步幅走开，肩颈放松、双臂轻松摆动。',
    mid: '保持能顺畅聊天的节奏，脚跟到脚掌平稳过渡。',
    cooldown: '最后 2 分钟慢慢放缓步频，顺便小幅转转脚踝。',
    technique: '步行时微收核心、视线看向前方，摆臂幅度自然即可，想提升心肺可以挑一段微坡或快走 5 分钟。'
  },
  run: {
    warmup: '前 2–3 分钟先快走或超慢跑把关节和心率唤醒，步频轻一点。',
    mid: '保持“能说完整短句”的轻松配速，呼吸尽量 2 步一吸、2 步一呼或按自己的舒适节律。',
    cooldown: '最后 2 分钟切回慢走让心率回落，跑完记得拉伸小腿和髋屈肌。',
    technique: '跑步不用刻意迈大步，落地靠近重心正下方、步频略快反而更省膝盖。'
  },
  bike: {
    warmup: '前 2 分钟用低阻力高踏频热身，先让膝盖适应转动。',
    mid: '保持圆滑踩踏，踩踏发力均衡，上身不要过度耸肩压车把。',
    cooldown: '最后 2 分钟调轻档位轻松空踩，缓解大腿前侧紧绷。',
    technique: '骑行时膝盖尽量对准脚尖方向，踏频保持在 75–90 左右比硬踩大齿比更护膝。'
  },
  strength: {
    warmup: '第一组用轻重量或徒手做 8–10 次预热，先把动作轨迹找稳。',
    mid: '离心下放慢一点（2–3 秒），发力时呼气、还原时吸气，组间歇 60–90 秒。',
    cooldown: '最后留 2 分钟轻柔拉伸今天练到的肌群，肩背或臀腿放松一下。',
    technique: '力量训练看重动作控制和稳定，宁可用“刚刚好、还能再做 2 次”的重量，也不要借力硬冲。'
  },
  ball: {
    warmup: '先绕场地慢跑 1 分钟，再转转手腕、脚踝和髋关节预防急停扭伤。',
    mid: '注意变向时屈膝降重心，别锁死膝盖急停，随时补充小口水分。',
    cooldown: '打完后走动 2 分钟平复呼吸，拉伸小腿、大腿后侧和持拍/投掷侧肩臂。',
    technique: '球类运动急停急起多，做好脚踝和膝周稳定比一味拼爆发更重要。'
  },
  mobility: {
    warmup: '先做 3 次深长的腹式呼吸，把肩膀从耳朵边放下来。',
    mid: '每个动作停在“有温和牵拉感但不刺痛”的位置，保持匀速呼吸。',
    cooldown: '最后安静站立或躺平放松 30 秒，感受身体变轻的感觉。',
    technique: '舒展训练不用追求拉到极限，配合慢呼气往往比硬压更有效果。'
  }
};

function tipFor(sportId) {
  return SPORT_TIPS[sportId] || SPORT_TIPS.walk;
}

function weakestDimension(view) {
  const dims = (view && view.body && view.body.dimensions) || [];
  if (!dims.length) return null;
  return [...dims].sort((a, b) => a.tier - b.tier)[0];
}

function sportForDimension(dimId) {
  return {
    upper: { sport: 'strength', trainingPart: 'upper', label: '力量 · 胸背手臂' },
    lower: { sport: 'strength', trainingPart: 'lower', label: '力量 · 腿与臀' },
    core: { sport: 'strength', trainingPart: 'core', label: '力量 · 核心' },
    stamina: { sport: 'walk', trainingPart: 'full', label: '步行 / 慢跑' },
    agility: { sport: 'ball', trainingPart: 'full', label: '球类协调' },
    mobility: { sport: 'mobility', trainingPart: 'full', label: '舒展放松' }
  }[dimId] || { sport: 'walk', trainingPart: 'full', label: '轻松步行' };
}

function buildAction(sportId, minutes, trainingPart = 'full', title) {
  const sp = model.sport(sportId);
  return {
    type: 'start_workout',
    sport: sp.id,
    minutes: Math.max(10, Math.min(90, Math.round(Number(minutes) || 20))),
    trainingPart: sp.id === 'strength' ? (trainingPart || 'full') : 'full',
    label: title || `去练 ${sp.name} · ${Math.max(10, Math.min(90, Math.round(Number(minutes) || 20)))} 分钟`
  };
}

function proactivePrompt(state, session = null, today = model.dateKey()) {
  const view = companion.view(state, today);

  if (session && session.active) {
    const sp = model.sport(session.sport);
    const tips = tipFor(sp.id);
    const elapsed = Number(session.elapsedSeconds || 0);
    const targetSec = Math.max(60, Number(session.targetMinutes || 20) * 60);
    const ratio = elapsed / targetSec;

    if (session.discomfort === '有' || session.feeling === '吃力') {
      return {
        id: `session-adjust-${sp.id}`,
        trigger: 'adjust',
        phase: '调整建议',
        title: 'AI 教练 · 放慢节奏护住状态',
        message: `你反馈了${session.discomfort === '有' ? '有点不适' : '比较吃力'}。现在立刻降速、减少负重或改做轻柔舒展，不必硬撑到原定时间。`,
        quickReplies: ['换成舒展收尾', '我休息一会儿', '怎么判断要不要停？'],
        suggestedAction: {
          type: 'finish_early',
          label: '提前收操并记录这次感受'
        }
      };
    }

    if (ratio >= 0.85) {
      return {
        id: `session-cooldown-${sp.id}`,
        trigger: 'cooldown',
        phase: '收尾放松',
        title: `AI 教练 · ${sp.name}快到目标啦`,
        message: tips.cooldown,
        quickReplies: ['结束后怎么拉伸？', '今天算练到位了吗？'],
        suggestedAction: {
          type: 'complete_session',
          label: '完成并记下这次体感'
        }
      };
    }

    if (ratio >= 0.4 && !session.checkedIn) {
      return {
        id: `session-checkin-${sp.id}`,
        trigger: 'checkin',
        phase: '训练中段检查',
        title: 'AI 教练 · 现在感觉怎么样？',
        message: `已经坚持 ${Math.max(1, Math.floor(elapsed / 60))} 分钟了。点一下当前体感，我帮你微调接下来的节奏。`,
        quickReplies: ['感觉很轻松', '刚刚好，继续保持', '有点吃力了', '关节有点不适'],
        suggestedAction: null
      };
    }

    if (elapsed < 150) {
      return {
        id: `session-warmup-${sp.id}`,
        trigger: 'warmup',
        phase: '热身开场',
        title: `AI 教练 · ${sp.name}开场提示`,
        message: tips.warmup,
        quickReplies: ['呼吸怎么配合？', '热身多久够了？'],
        suggestedAction: null
      };
    }

    return {
      id: `session-mid-${sp.id}`,
      trigger: 'steady',
      phase: '伴随进行中',
      title: `AI 教练 · ${sp.name}节奏提示`,
      message: tips.mid,
      quickReplies: ['现在可以加点强度吗？', '感觉有点吃力怎么办？'],
      suggestedAction: null
    };
  }

  // Daily home / pre-workout proactive coaching
  if (view.rest) {
    return {
      id: `home-rest-${today}`,
      trigger: 'rest',
      phase: '主动恢复日',
      title: 'AI 教练 · 今天放心歇一歇',
      message: '你标记了今天休息。如果想顺手活动肩颈，5–10 分钟轻柔舒展就够，完全不用有负担。',
      quickReplies: ['休息日做点轻拉伸？', '明天怎么安排比较顺？'],
      suggestedAction: buildAction('mobility', 10, 'full', '轻柔舒展 10 分钟')
    };
  }

  if (view.returning) {
    const mins = Math.min(20, model.suggestedMinutes(state));
    return {
      id: `home-return-${today}`,
      trigger: 'returning',
      phase: '久违重逢',
      title: 'AI 教练 · 欢迎回来',
      message: `好久没记了，重启第一步最重要的是“毫无阻力”。今天推荐用 ${mins} 分钟轻松步行或舒展重新找回节奏。`,
      quickReplies: ['帮我定一个本周重启计划', '久没练要注意什么？'],
      suggestedAction: buildAction('walk', mins, 'full', `轻松步行 ${mins} 分钟`)
    };
  }

  const gentle = model.gentleNeeded(state);
  const picks = model.suggestions(state);
  if (!state.logs.length) {
    return {
      id: `home-first-${today}`,
      trigger: 'onboarding',
      phase: '初次同行',
      title: 'AI 教练 · 随时开聊',
      message: '告诉我你今天精力如何、有多少空余时间，我可以帮你在步行、跑步、骑行、力量、球类或舒展里挑一个最顺手的开场。',
      quickReplies: ['我只有 15 分钟练什么？', '零基础想养成习惯怎么开始？'],
      suggestedAction: buildAction('walk', 20, 'full', '开始 20 分钟轻松步行')
    };
  }

  if (gentle && picks.length) {
    const rec = picks[1] || picks[0];
    return {
      id: `home-gentle-${today}`,
      trigger: 'recovery',
      phase: '体感关怀',
      title: 'AI 教练 · 先顺着身体缓一缓',
      message: `最近几次记录里提到了吃力或不适，今天不建议硬上强度。试试 ${rec.minutes} 分钟${model.sport(rec.sport).name}，让身体舒服恢复。`,
      quickReplies: ['为什么建议减量？', '还有别的温和运动吗？'],
      suggestedAction: buildAction(rec.sport, rec.minutes, 'full')
    };
  }

  const weak = weakestDimension(view);
  const primary = picks[0];
  const dimTip = weak ? sportForDimension(weak.id) : null;
  if (primary) {
    return {
      id: `home-daily-${today}`,
      trigger: 'daily',
      phase: '今日建议',
      title: 'AI 教练 · 今日节奏已备好',
      message: `基于你最近 ${model.averageMinutes(state)} 分钟的平均节奏${weak ? `，加上「${weak.name}」维度还在 ${weak.label}` : ''}，今天推荐 ${primary.minutes} 分钟${model.sport(primary.sport).name}${dimTip && dimTip.sport !== primary.sport ? `，或者换换口味练 ${dimTip.label}` : ''}。`,
      quickReplies: ['给我两套今天的选择', '分析一下我最近的状态'],
      suggestedAction: buildAction(primary.sport, primary.minutes, 'full')
    };
  }

  return {
    id: `home-fallback-${today}`,
    trigger: 'daily',
    phase: '随时伴随',
    title: 'AI 教练在线',
    message: '点开聊聊你今天的精力、时间或想重点练的部位，我来给你安排。',
    quickReplies: ['今天练什么好？', '帮我看下本周进展'],
    suggestedAction: null
  };
}

function sessionStep(session, report) {
  const sp = model.sport((session && session.sport) || 'walk');
  if (report === '吃力' || report === '有点吃力' || report === '有不适' || report === '关节有点不适') {
    return {
      feeling: report.includes('不适') ? '吃力' : '吃力',
      discomfort: report.includes('不适') ? '有' : (session.discomfort || '无'),
      reply: `收到！已经把${sp.name}的强度提示调低。接下来放慢呼吸节奏，如果疼痛或胸闷持续，直接点“提前结束”，今天练到这已经很够了。`,
      shouldSlowDown: true
    };
  }
  if (report === '轻松' || report === '感觉很轻松') {
    return {
      feeling: '轻松',
      discomfort: '无',
      reply: `状态很赞！现在${sp.name}游刃有余，保持这个流畅度就好，不需要刻意透支自己。`,
      shouldSlowDown: false
    };
  }
  return {
    feeling: '刚刚好',
    discomfort: '无',
    reply: `“刚刚好”是最稳的进步区间，继续按当前呼吸和节奏推进，最后留 2 分钟收尾即可。`,
    shouldSlowDown: false
  };
}

function respond(state, userMessage, context = {}, today = model.dateKey()) {
  const text = String(userMessage || '').trim();
  const lower = text.toLowerCase();
  const view = companion.view(state, today);
  const session = context.session && context.session.active ? context.session : null;
  const activeSport = session ? session.sport : (model.favoriteSport(state) || 'walk');
  const tips = tipFor(activeSport);
  const picks = model.suggestions(state);
  const gentle = model.gentleNeeded(state);
  const weak = weakestDimension(view);

  if (!text) {
    return {
      reply: '我在呢！你可以问我“今天练什么”“最近状态怎么样”，或者训练时直接告诉我你现在的体感。',
      mood: view.mood,
      suggestions: ['今天练什么好？', '分析我最近的状态', '只有 15 分钟怎么练？'],
      action: null
    };
  }

  // 1. Discomfort / pain / fatigue
  if (/痛|伤|不舒服|不适|头晕|胸闷|抽筋|吃力|好累|太累|没劲|疲惫|喘/.test(text)) {
    const safeAction = session
      ? { type: 'finish_early', label: '先停下来记录这次体感' }
      : buildAction('mobility', 12, 'full', '改为 12 分钟舒展放松');
    return {
      reply: session
        ? `训练中如果感到${/痛|伤|晕|闷/.test(text) ? '明显疼痛或不适' : '很吃力'}，立刻放慢甚至停止是最聪明的决定。${tips.cooldown} 我建议现在就结束这轮训练，先照顾身体，搭子不会因为你保护自己而掉进度。`
        : `身体发出吃力或不适信号时，最有效的是“主动降负荷”。今天建议跳过高强度，改做 10–15 分钟轻柔舒展或完全休息一天；把状态养回来，后面的训练质量才高。`,
      mood: 'soft',
      suggestions: ['怎么判断是不是拉伤？', '帮我换成舒展模式', '今天记为休息日'],
      action: safeAction
    };
  }

  // 2. Time-constrained workouts (e.g. 10 / 15 / 20 min)
  const minMatch = text.match(/(\d+)\s*(分钟|min)/i);
  if (minMatch || /没时间|时间紧|碎片|很快/.test(text)) {
    const mins = minMatch ? Math.max(10, Math.min(60, Number(minMatch[1]))) : 15;
    const sportPick = gentle ? 'mobility' : (mins <= 15 ? 'strength' : 'walk');
    const partPick = sportPick === 'strength' ? 'core' : 'full';
    const act = buildAction(sportPick, mins, partPick, `开启 ${mins} 分钟${model.sport(sportPick).name}`);
    return {
      reply: `只有 ${mins} 分钟也能练得很有效：${gentle ? '你最近偏疲劳，用舒展打开肩背和髋部收益最高。' : mins <= 15 ? '推荐短时核心/自重力量，效率高且不用换场。' : '推荐稳定配速步行或慢跑，足够唤醒心肺。'} 分钟数不决定成长，动起来就算稳稳记下一天！`,
      mood: 'steady',
      suggestions: ['换成有氧可以吗？', '如果只有 10 分钟呢？'],
      action: act
    };
  }

  // 3. Weekly review / status / progress / companion growth
  if (/状态|总结|分析|进步|上周|本周|回顾|数据|怎么样|弱项|薄弱|搭子|成长/.test(text)) {
    const avg = model.averageMinutes(state);
    const fav = model.favoriteSport(state);
    const favName = fav ? model.sport(fav).name : '暂无偏好';
    const weakText = weak ? `目前「${weak.name}」还在 Lv.${weak.tier}（${weak.label}），可以适当照顾一下。` : '';
    const dimPick = weak ? sportForDimension(weak.id) : { sport: 'walk', trainingPart: 'full' };
    return {
      reply: state.logs.length
        ? `这周你已运动 ${view.week.days} 天、主动休息 ${view.week.rests} 天，平均每次 ${avg} 分钟，最常练的是${favName}。${view.week.evidence} ${weakText}`
        : `目前还没有历史训练记录。只要你完成第 1 次记录，我就能开始追踪你和搭子的 6 维成长变化（肩臂、腿部、躯干、耐力、协调、舒展）。`,
      mood: view.mood,
      suggestions: ['今天练什么补短板？', '怎么升级更快？'],
      action: buildAction(dimPick.sport, Math.max(15, model.suggestedMinutes(state)), dimPick.trainingPart)
    };
  }

  // 4. Technique, breathing, warmup, cooldown, strength sets
  if (/呼吸|配速|热身|拉伸|动作|技巧|几组|重量|姿势|膝盖|腰|肩|核心|腿/.test(text)) {
    let targetSport = activeSport;
    if (/跑/.test(text)) targetSport = 'run';
    else if (/骑/.test(text)) targetSport = 'bike';
    else if (/力|举|肩|背|胸|臂|腿|臀|核心|几组|重量/.test(text)) targetSport = 'strength';
    else if (/球/.test(text)) targetSport = 'ball';
    else if (/伸|舒展|柔韧/.test(text)) targetSport = 'mobility';

    const t = tipFor(targetSport);
    const spName = model.sport(targetSport).name;
    const part = /肩|背|胸|臂/.test(text) ? 'upper' : /腿|臀|膝/.test(text) ? 'lower' : /核心|腰/.test(text) ? 'core' : 'full';
    return {
      reply: `关于${spName}的关键要领：${t.technique}\n• 热身：${t.warmup}\n• 训练中：${t.mid}`,
      mood: 'steady',
      suggestions: ['现在开始练一轮', '练完怎么放松？'],
      action: session ? null : buildAction(targetSport, model.suggestedMinutes(state), part)
    };
  }

  // 5. Rest / guilt / skip
  if (/休息|偷懒|不想动|歇|停|请假|太忙/.test(text)) {
    return {
      reply: `不想动的时候就安心休息！Pacer 不会因为你停练扣分，搭子的肌肉和成长都会完整保留。如果你愿意动 5–10 分钟做个轻舒展很好，直接点“今日歇一歇”也非常棒。`,
      mood: 'rest',
      suggestions: ['帮我安排 10 分钟舒展', '明天再恢复怎么练？'],
      action: buildAction('mobility', 10, 'full', '只做 10 分钟舒展')
    };
  }

  // 6. Recommendation / plan / what to do today
  if (/练什么|推荐|计划|安排|选择|开始|建议|怎么练|目标|习惯|体能|减脂|增肌/.test(text) || lower.includes('plan')) {
    const first = picks[0] || { sport: 'walk', minutes: 20, title: '轻松开场' };
    const second = picks[1] || { sport: 'mobility', minutes: 15, title: '舒展调整' };
    const weakPick = weak ? sportForDimension(weak.id) : null;
    const recAction = buildAction(first.sport, first.minutes, weakPick && weakPick.sport === first.sport ? weakPick.trainingPart : 'full');
    return {
      reply: `结合你的目标${state.goal ? `「${state.goal}」` : ''}和近期体感，给你两套今天的选择：\n1）主推：${model.sport(first.sport).name} ${first.minutes} 分钟（${first.title}）\n2）备选：${model.sport(second.sport).name} ${second.minutes} 分钟（${second.title}）${weak ? `\n顺带一提，搭子的「${weak.name}」还有很大成长空间，挑一项顺手的开始就行。` : ''}`,
      mood: gentle ? 'soft' : 'light',
      suggestions: ['我选方案 1，马上开始', '换成力量训练', '今天想轻松一点'],
      action: recAction
    };
  }

  // 7. Default conversational reply anchored in current context
  const defaultSport = session ? session.sport : (picks[0] ? picks[0].sport : 'walk');
  const defaultMin = session ? (session.targetMinutes || 20) : model.suggestedMinutes(state);
  return {
    reply: session
      ? `收到，你在进行${model.sport(defaultSport).name}（目标 ${defaultMin} 分钟）。${tips.mid} 如果呼吸变急或感觉吃力，随时点选你的体感，我立刻帮你调节奏。`
      : `明白！记住 Pacer 的节奏：不用追求一次练到力竭，每周稳定在舒适区累积天数最重要。今天要不要来一轮 ${defaultMin} 分钟的${model.sport(defaultSport).name}？`,
    mood: view.mood,
    suggestions: ['今天练什么好？', '分析我最近的状态', '教我动作和呼吸要领'],
    action: session ? null : buildAction(defaultSport, defaultMin, 'full')
  };
}

module.exports = {
  SPORT_TIPS,
  proactivePrompt,
  sessionStep,
  respond
};
