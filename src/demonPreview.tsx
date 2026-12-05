import { createRoot } from 'react-dom/client';
import { DemonTrialIntro } from './components/DemonTrialIntro';
import { HeroAuraDisplay } from './components/HeroAuraDisplay';
import { buildAiOpponent } from './engines/battleEngine';
import './index.css';

/**
 * 本地调试入口：npm run dev 后打开
 *   /demon-preview.html              心魔试炼入场过场（默认停留，方便截图）
 *   /demon-preview.html?auto=1       过场自动走完并淡出
 *   /demon-preview.html?still=1      冻结动画到终态（headless 截图用）
 *   /demon-preview.html?view=boss    看对战里心魔试炼对手的实际立绘
 */
const params = new URLSearchParams(location.search);
const auto = params.get('auto') === '1';
const view = params.get('view');

const root = createRoot(document.getElementById('root')!);

if (view === 'boss') {
  // 走真实战斗数据链路，确保预览的就是上场那张皮
  const opponent = buildAiOpponent({
    mode: 'demon_trial',
    playerRealmIndex: 8,
    playerCharacterId: 'lin_qingfeng',
  });
  root.render(
    <div
      className="relative min-h-screen w-full bg-[#060913] bg-cover bg-center flex flex-col items-center justify-end pb-24 gap-4 text-slate-200"
      style={{ backgroundImage: "url('/assets/arena_qingyun.jpg')" }}
    >
      <div className="absolute inset-0 bg-slate-950/55" />
      <div className="relative">
        <HeroAuraDisplay
          skin={opponent.skin}
          isBoss
          side="right"
          animState="idle"
          sizeClass="h-56 sm:h-72 md:h-96"
        />
      </div>
      <div className="relative text-center text-xs tracking-[0.3em] text-slate-300">
        {opponent.displayName} · {opponent.skin.rarity}
      </div>
    </div>
  );
} else {
  root.render(<DemonTrialIntro auto={auto} onDone={() => location.reload()} />);
}
