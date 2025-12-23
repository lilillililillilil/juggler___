Chart.defaults.devicePixelRatio = Math.max(window.devicePixelRatio || 1, 2);


let pieChart = null;
let gaugeChart = null;

/* 小数1桁表示 */
function fmt1(x) {
  return (Math.round(x * 10) / 10).toFixed(1);
}

/* 入力値取得 */
function getPayload() {
  return {
    machine: document.getElementById("machine").value,
    total_games: document.getElementById("total_games").value,
    big_count: document.getElementById("big_count").value,
    reg_count: document.getElementById("reg_count").value,
  };
}

/* 計算 */
async function calc() {
  const payload = getPayload();

  const res = await fetch("/api/calc", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await res.json();

  if (!data.ok || !data.ready) {
    document.getElementById("resultArea").style.display = "none";
    return;
  }

  /* ===== 表示 ===== */
  document.getElementById("resultArea").style.display = "block";
  document.getElementById("mostSetting").textContent = `設定${data.most_likely_setting}`;
  document.getElementById("mostPercent").textContent = fmt1(data.most_likely_percent);
  document.getElementById("expectedSetting").textContent = fmt1(data.expected_setting);

  /* ===== 設定割合 ===== */
  const keys = Object.keys(data.result).map(Number).sort((a, b) => a - b);
  const labels = keys.map(k => `設定${k}`);
  const values = keys.map(k => data.result[String(k)]);

  /* ===== 最大の扇形 ===== */
  let maxIdx = 0;
  for (let i = 1; i < values.length; i++) {
    if (values[i] > values[maxIdx]) maxIdx = i;
  }
  const maxSetting = keys[maxIdx];

  /* ===== 円グラフ ===== */
  const pieCtx = document.getElementById("pieChart");

  const pieDataset = {
    data: values,
    backgroundColor: [
      "#cbd5e1",
      "#94a3b8",
      "#64748b",
      "#60a5fa",
      "#3b82f6",
      "#1d4ed8"
    ],
    borderWidth: 0, // 白枠なし
    offset: (ctx) => (ctx.dataIndex === maxIdx ? 22 : 0), // 最大だけ強調
  };

  if (!pieChart) {
    pieChart = new Chart(pieCtx, {
      type: "pie",
      data: { labels, datasets: [pieDataset] },
      options: {
            responsive: true,
            maintainAspectRatio: true,

            // ★ ここが画質の決定打
            devicePixelRatio: window.devicePixelRatio || 2,

            plugins: {
            legend: { display: false },

            datalabels: {
            color: "#ffffff",
                font: {
                weight: "bold",
                size: 18
            },
            formatter: (value, ctx) => {
                const label = ctx.chart.data.labels[ctx.dataIndex];
                return `${label}\n${value.toFixed(1)}%`;
            },
            display: (ctx) => ctx.dataset.data[ctx.dataIndex] >= 10
            }
        }
        },

      plugins: [ChartDataLabels]
    });
  } else {
    pieChart.data.labels = labels;
    pieChart.data.datasets[0].data = values;
    pieChart.data.datasets[0].offset = (ctx) => (ctx.dataIndex === maxIdx ? 22 : 0);
    pieChart.update();
  }

  /* ===== 円グラフ下の設定一覧 ===== */
  const ul = document.getElementById("listArea");
  ul.innerHTML = "";

  keys.forEach(k => {
    const p = data.result[String(k)];
    const li = document.createElement("li");
    li.textContent = `設定${k}：${fmt1(p)}%`;

    if (p < 0.1) li.classList.add("zero");        // ほぼ0%は薄く
    if (k === maxSetting) li.classList.add("high"); // 最大は強調

    ul.appendChild(li);
  });

  /* ===== 期待設定 半円ゲージ ===== */
  const ratio = Math.max(0, Math.min(6, data.expected_setting)) / 6;
  const gaugeCtx = document.getElementById("gaugeChart");

  if (!gaugeChart) {
    gaugeChart = new Chart(gaugeCtx, {
      type: "doughnut",
      data: {
        labels: ["期待設定", "残り"],
        datasets: [{
          data: [ratio, 1 - ratio],
          backgroundColor: ["#3b82f6", "#020617"],
          borderWidth: 0,
          cutout: "75%"
        }]
      },
      options: {
        rotation: -90,
        circumference: 180,
        plugins: { legend: { display: false } }
      }
    });
  } else {
    gaugeChart.data.datasets[0].data = [ratio, 1 - ratio];
    gaugeChart.update();
  }
}

/* ===== 入力イベント（リアルタイム + デバウンス） ===== */
let timer = null;

function scheduleCalc() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    calc().catch(console.error);
  }, 250);
}

["machine", "total_games", "big_count", "reg_count"].forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener("input", scheduleCalc);
  el.addEventListener("change", scheduleCalc);
});
