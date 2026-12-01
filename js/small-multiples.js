export default function smallMultiples({
  el,
  data,
  yDomain,
  yTicks,
  repeatAllLines,
}) {
  ///////////////////////////////////////////////////////////
  //// Process data /////////////////////////////////////////
  ///////////////////////////////////////////////////////////
  const seriesData = processData(data);

  function processData(data) {
    const dateKey = data.columns[0];
    const seriesKeys = data.columns.slice(1);
    return {
      dates: data.map((d) => d[dateKey]),
      series: seriesKeys.map((seriesKey) => {
        const values = data
          .map((d, i) => ({
            value: d[seriesKey],
            dateIndex: i,
          }))
          .filter((d) => d.value !== null);
        return {
          name: seriesKey,
          values,
        };
      }),
    };
  }

  ///////////////////////////////////////////////////////////
  //// Setup ////////////////////////////////////////////////
  ///////////////////////////////////////////////////////////
  let width, height, panelColumns, panelRows, panelWidth;

  const panelHeight = 200;
  const panelGap = 10;
  const minPanelWidth = 112;
  const possiblePanelColumns = [4, 2];

  const marginTop = 32;
  const marginRight = 4;
  const marginBottom = 24;
  const marginLeft = 4;
  const marginYAxes = 40;

  const backgroundLineStrokeWidth = 1;
  const foregroundLineStrokeWidth = 2;
  const symbolRadius = 2.5;

  const tooltipRadius = 6;
  const tooltipLength = 10;

  const xPanel = d3.scaleBand();
  const yPanel = d3
    .scaleBand()
    .paddingInner(panelGap / (panelGap + panelHeight));
  const x = d3.scaleLinear().domain(d3.extent(seriesData.dates));
  const y = d3
    .scaleLinear()
    .domain(yDomain)
    .range([panelHeight - marginBottom, marginTop]);

  const line = d3
    .line()
    .x((d) => x(seriesData.dates[d.dateIndex]))
    .y((d) => y(d.value))
    .defined((d) => d !== null);

  new ResizeObserver((entries) =>
    entries.forEach((entry) => resized(entry.contentRect)),
  ).observe(el);

  function resized(contentRect) {
    width = contentRect.width;

    [panelColumns, panelRows] = computePanelLayout({
      width,
      marginYAxes,
      minPanelWidth,
      panelGap,
      possiblePanelColumns,
      panelTotal: seriesData.series.length,
    });

    panelWidth = computePanelWidth({
      width,
      marginYAxes,
      panelColumns,
      panelGap,
    });

    height = computeHeight({ panelRows, panelGap, panelHeight });

    xPanel
      .domain(d3.range(panelColumns))
      .range([marginYAxes, width])
      .paddingInner(panelGap / (panelGap + panelWidth));

    yPanel.domain(d3.range(panelRows)).range([0, height]);

    x.range([marginLeft, panelWidth - marginRight]);

    svg
      .attr("width", width)
      .attr("height", height)
      .attr("viewBox", [0, 0, width, height]);

    render();
  }

  ///////////////////////////////////////////////////////////
  //// Layout ///////////////////////////////////////////////
  ///////////////////////////////////////////////////////////
  function computePanelLayout({
    width,
    marginYAxes,
    minPanelWidth,
    panelGap,
    possiblePanelColumns,
    panelTotal,
  }) {
    const panelColumns =
      possiblePanelColumns.find((panelColumns) => {
        return (
          width -
            marginYAxes -
            minPanelWidth * panelColumns -
            panelGap * (panelColumns - 1) >=
          0
        );
      }) || 1;

    const panelRows = Math.ceil(panelTotal / panelColumns);

    return [panelColumns, panelRows];
  }

  function computePanelWidth({ width, marginYAxes, panelColumns, panelGap }) {
    return (width - marginYAxes + panelGap) / panelColumns - panelGap;
  }

  function computeHeight({ panelRows, panelGap, panelHeight }) {
    return (panelGap + panelHeight) * panelRows - panelGap;
  }

  ///////////////////////////////////////////////////////////
  //// Render ///////////////////////////////////////////////
  ///////////////////////////////////////////////////////////
  const container = d3.select(el).classed("small-multiples", true);

  const svg = container.append("svg");
  const yAxesG = svg.append("g").attr("class", "axes");
  let panelG = svg.append("g").attr("class", "panels").selectChildren(".panel");
  let tooltipPanelG = svg
    .append("g")
    .attr("class", "tooltip-panels")
    .selectChildren(".tooltip-panel");

  function render() {
    renderYAxes();
    renderPanels();
    renderPanelCapture();
    renderPanelTitle();
    renderPanelYAxis();
    renderPanelXAxis();
    renderPanelBodyBackground();
    renderPanelBodyForeground();
    renderPanelAnnotations();
    renderTooltipPanel();
  }

  function renderYAxes() {
    yAxesG
      .attr("transform", `translate(${marginYAxes},0)`)
      .selectChildren(".axis")
      .data(d3.range(panelRows))
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "axis")
          .attr("text-anchor", "end")
          .attr("dominant-baseline", "central"),
      )
      .attr("transform", (i) => `translate(0,${yPanel(i)})`)
      .selectChildren(".tick")
      .data(yTicks, (d) => d)
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "tick")
          .call((g) =>
            g
              .append("text")
              .attr("dx", -8)
              .text((d, i) => (i === yTicks.length - 1 ? `${d}%` : `${d}`)),
          ),
      )
      .attr("transform", (d) => `translate(0,${y(d)})`);
  }

  function renderPanels() {
    panelG = panelG
      .data(seriesData.series, (d) => d.name)
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "panel")
          .on("mouseenter", moved)
          .on("mousemove", moved)
          .on("mouseleave", left)
          .call((g) => g.append("rect").attr("class", "panel-capture"))
          .call((g) => g.append("g").attr("class", "panel-title"))
          .call((g) => g.append("g").attr("class", "axis axis--y"))
          .call((g) => g.append("g").attr("class", "axis axis--x"))
          .call((g) =>
            g
              .append("g")
              .attr("class", "panel-body")
              .call((g) =>
                g.append("g").attr("class", "layer layer--background"),
              )
              .call((g) =>
                g.append("g").attr("class", "layer layer--foreground"),
              ),
          )
          .call((g) => g.append("g").attr("class", "annotations")),
      )
      .attr("transform", (_, i) => {
        const column = i % panelColumns;
        const row = Math.floor(i / panelColumns);
        return `translate(${xPanel(column)},${yPanel(row)})`;
      });
  }

  function renderPanelCapture() {
    panelG
      .select(".panel-capture")
      .attr("width", panelWidth)
      .attr("y", 4)
      .attr("height", panelHeight - 4 - 4);
  }

  function renderPanelTitle() {
    panelG
      .select(".panel-title")
      .attr("transform", `translate(0,${marginTop})`)
      .selectChildren()
      .data((d) => [d])
      .join((enter) =>
        enter
          .append("text")
          .attr("dominant-baseline", "text-after-edge")
          .attr("y", -12)
          .text((d) => d.name),
      );
  }

  function renderPanelYAxis() {
    panelG
      .select(".axis--y")
      .selectChildren(".tick")
      .data(yTicks, (d) => d)
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "tick")
          .classed("is-zero", (d) => d === 0)
          .call((g) => g.append("line")),
      )
      .attr("transform", (d) => `translate(0,${y(d)})`)
      .select("line")
      .attr("x2", panelWidth);
  }

  function renderPanelXAxis() {
    const xTicks = [seriesData.dates.at(0), seriesData.dates.at(-1)];

    panelG
      .select(".axis--x")
      .attr("transform", `translate(0,${panelHeight - marginBottom})`)
      .selectChildren(".tick")
      .data(xTicks, (d) => d)
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "tick")
          .call((g) =>
            g
              .append("text")
              .attr("text-anchor", (_, i) => (i === 0 ? "start" : "end"))
              .attr("dominant-baseline", "text-before-edge")
              .attr("y", 4)
              .text((d) => `${d}`),
          ),
      )
      .attr("transform", (d) => `translate(${x(d)},0)`);
  }

  function renderPanelBodyBackground() {
    panelG
      .select(".layer--background")
      .selectChildren(".line")
      .data(repeatAllLines ? seriesData.series : [], (d) => d.name)
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "line")
          .call((g) =>
            g
              .append("path")
              .attr("class", "line-path")
              .attr("stroke-width", backgroundLineStrokeWidth),
          ),
      )
      .select(".line-path")
      .attr("d", (d) => line(d.values));
  }

  function renderPanelBodyForeground() {
    const lineG = panelG
      .select(".layer--foreground")
      .selectChildren(".line")
      .data(
        (d) => [d],
        (d) => d.name,
      )
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "line")
          .call((g) =>
            g
              .append("path")
              .attr("class", "line-path")
              .attr("stroke-width", foregroundLineStrokeWidth),
          )
          .call((g) => g.append("g").attr("class", "line-symbols")),
      );

    lineG.select(".line-path").attr("d", (d) => line(d.values));

    lineG
      .select(".line-symbols")
      .selectChildren()
      .data((d) => [d.values.at(0), d.values.at(-1)])
      .join((enter) =>
        enter
          .append("circle")
          .attr("class", "line-symbol")
          .attr("r", symbolRadius),
      )
      .attr("cx", (d) => x(seriesData.dates[d.dateIndex]))
      .attr("cy", (d) => y(d.value));
  }

  function renderPanelAnnotations() {
    panelG
      .select(".annotations")
      .selectChildren(".annotation")
      .data((d) => [d.values.at(-1)])
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "annotation")
          .attr("text-anchor", "middle")
          .attr("dominant-baseline", "text-before-edge")
          .call((g) =>
            g
              .append("text")
              .attr("dy", 4)
              .text((d) => `${d.value}`),
          ),
      )
      .attr(
        "transform",
        (d) => `translate(${x(seriesData.dates[d.dateIndex])},${y(d.value)})`,
      );
  }

  function renderTooltipPanel() {
    tooltipPanelG = tooltipPanelG
      .data(seriesData.series, (d) => d.name)
      .join((enter) => enter.append("g").attr("class", "tooltip-panel"))
      .classed("is-end-aligned", (_, i) => {
        const column = i % panelColumns;
        return column >= panelColumns / 2;
      })
      .attr("transform", (_, i) => {
        const column = i % panelColumns;
        const row = Math.floor(i / panelColumns);
        return `translate(${xPanel(column)},${yPanel(row)})`;
      });
  }

  function showTooltip() {
    const tooltip = tooltipPanelG
      .classed("is-visible", true)
      .classed("is-current", (d) => d.name === activeName)
      .selectChildren(".tooltip")
      .data((d) =>
        [
          {
            date: seriesData.dates[activeDateIndex],
            value: d.values.find((e) => e.dateIndex === activeDateIndex)?.value,
          },
        ].filter((d) => d.value !== undefined),
      )
      .join((enter) =>
        enter
          .append("g")
          .attr("class", "tooltip")
          .call((g) =>
            g
              .append("circle")
              .attr("class", "tooltip-circle")
              .attr("r", tooltipRadius),
          )
          .call((g) =>
            g
              .append("line")
              .attr("class", "tooltip-line")
              .attr("y1", -tooltipRadius)
              .attr("y2", -tooltipRadius - tooltipLength),
          )
          .call((g) =>
            g
              .append("text")
              .attr("class", "tooltip-value")
              .attr("y", -tooltipRadius - tooltipLength - 4),
          )
          .call((g) =>
            g
              .append("text")
              .attr("class", "tooltip-date")
              .attr("y", -tooltipRadius - tooltipLength - 4)
              .attr("dy", "-1.1em"),
          ),
      )
      .attr("transform", (d) => `translate(${x(d.date)},${y(d.value)})`);

    tooltip.each(function () {
      const isEndAligned = d3.select(this.parentNode).classed("is-end-aligned");

      const tooltip = d3
        .select(this)
        .attr("text-anchor", isEndAligned ? "end" : "start");
      tooltip
        .select(".tooltip-value")
        .attr("dx", isEndAligned ? "0.5ch" : "-0.5ch")
        .text((d) => d.value);
      tooltip
        .select(".tooltip-date")
        .attr("dx", isEndAligned ? "0.5ch" : "-0.5ch")
        .text((d) => d.date);
    });
  }

  function hideTooltip() {
    tooltipPanelG.classed("is-visible", false);
  }

  ///////////////////////////////////////////////////////////
  //// Interactivity ////////////////////////////////////////
  ///////////////////////////////////////////////////////////
  let activeName, activeDateIndex;

  function moved(event, d) {
    let changed = false;

    if (activeName !== d.name) {
      activeName = d.name;
      changed = true;
    }

    const [mx] = d3.pointer(event, this);
    const date = Math.round(x.invert(mx));
    const dateIndex = d3.bisectCenter(
      seriesData.dates,
      date,
      0,
      seriesData.dates.length,
    );
    const panelDateIndexes = d.values.map((d) => d.dateIndex);
    const panelDateIndex =
      panelDateIndexes[d3.bisectCenter(panelDateIndexes, dateIndex)];
    if (activeDateIndex !== panelDateIndex) {
      activeDateIndex = panelDateIndex;
      changed = true;
    }

    if (changed) showTooltip();
  }

  function left() {
    activeName = null;
    activeDateIndex = null;
    hideTooltip();
  }
}
