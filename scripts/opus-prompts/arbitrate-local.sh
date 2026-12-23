#!/bin/bash
# 本机 Opus 终审（2026-12-23 起，Jason 选「A 省钱」）：用本机 Claude Code（claude -p，走订阅、不花 API 钱）
# 把四个库 data/pending.json 里拿不准的作品判掉，组装、提交、推到 main（同每日收录机器人的做法）。
# GitHub 上的工作流连不到本机，那边拿不准的照旧进 pending.json，这里每天清一次（T3 定时任务）。
#
# 只在专用 worktree（分支 arbiter-local）里跑：每次先 reset --hard 到 origin/main。
#   scripts/opus-prompts/arbitrate-local.sh          判、组装、提交、推送
#   scripts/opus-prompts/arbitrate-local.sh --dry    只判不写
# 退出码：0 正常（含没有要判的）；2 不在专用 worktree / 没装 claude；3 每日收录一直在跑，这次不判；其他 = 出错，看输出。
set -euo pipefail
SELF="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
cd "$(git rev-parse --show-toplevel)"
DRY=${1:-}
R=zhuyansen/jasonzhu.ai

if [ -z "${ARBITER_LOCAL_FRESH:-}" ]; then
  [ "$(git rev-parse --abbrev-ref HEAD)" = "arbiter-local" ] || { echo "只在专用 worktree（分支 arbiter-local）里跑"; exit 2; }
  command -v claude >/dev/null || { echo "没装 claude CLI"; exit 2; }
  # 每日收录（concurrency 组 opus-prompts）在跑就等，最多 3 小时：两边都改 data/，同时推会冲突
  for i in $(seq 1 90); do
    n=$(gh run list -R $R --workflow opus-prompts-daily.yml --limit 10 --json status --jq '[.[] | select(.status != "completed")] | length')
    [ "$n" = "0" ] && break
    [ "$i" = "90" ] && { echo "每日收录 3 小时还没跑完，这次不判"; exit 3; }
    sleep 120
  done
  git fetch -q origin main && git reset -q --hard origin/main
  # 换成刚拉下来的这一版脚本再跑
  ARBITER_LOCAL_FRESH=1 exec bash "$SELF" "$@"
fi

changed=()
for lib in opus gemini astra image; do
  n=$(node -e "const f='scripts/$lib-prompts/data/pending.json',fs=require('fs');console.log(fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')).length:0)")
  [ "$n" = "0" ] && continue
  ARBITER_TRANSPORT=claude-cli node scripts/opus-prompts/arbitrate-pending.mjs --lib "$lib" $DRY
  git diff --quiet -- "scripts/$lib-prompts/data" || changed+=("$lib")
done
[ -n "$DRY" ] && exit 0
[ ${#changed[@]} -eq 0 ] && { echo "没有要提交的"; exit 0; }

# 组装：同工作流「组装并编译」，顺序不能换（动画库取自 Claude 库；Astra 的种子取自 Claude、Gemini 库）
has() { [[ " ${changed[*]} " == *" $1 "* ]]; }
if has opus; then
  node scripts/opus-prompts/assemble.mjs --write && node scripts/generate-opus-prompts.mjs
  node scripts/animation-prompts/assemble.mjs --write && node scripts/generate-animation-prompts.mjs
fi
if has image; then node scripts/image-prompts/assemble.mjs --write && node scripts/generate-image-prompts.mjs; fi
if has gemini; then node scripts/gemini-prompts/assemble.mjs --write && node scripts/generate-gemini-prompts.mjs; fi
if has opus || has gemini || has astra; then node scripts/astra-prompts/assemble.mjs --write && node scripts/generate-astra-prompts.mjs; fi

# 路径同工作流的 DATA / OUTPUTS 系列
for lib in opus image gemini astra animation; do
  for p in "scripts/$lib-prompts/data" "src/content/$lib-prompts" "src/generated/$lib-prompts.json" "src/generated/$lib-prompts-full.json" "public/data/$lib-prompts"; do
    if [ -e "$p" ]; then git add "$p"; fi
  done
done
git diff --cached --quiet && { echo "组装后没有变化"; exit 0; }
git commit -q -m "⚖️ 提示词库本机终审 $(date -u +%F)（${changed[*]}）"
# 判的这几分钟里每日收录又开跑了：不推（它上线时 rebase 会和这边冲突，丢的是它那一天），明天重判
n=$(gh run list -R $R --workflow opus-prompts-daily.yml --limit 10 --json status --jq '[.[] | select(.status != "completed")] | length')
[ "$n" = "0" ] || { echo "每日收录正在跑，这次不推，下次重判"; exit 3; }
git pull -q --rebase origin main
git push -q origin HEAD:main
echo "已推送 $(git rev-parse --short HEAD)：${changed[*]}"
