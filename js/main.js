import smallMultiples from "./small-multiples.js";

d3.csv(
  "data/Economic-Optimism-Trending-Downward-in-All-G7-Countries.csv",
  d3.autoType,
).then((data) => {
  const yDomain = [0, 75];
  const yTicks = [0, 25, 50, 75];

  smallMultiples({
    el: document.querySelector("#original"),
    data,
    yDomain,
    yTicks,
    repeatAllLines: false,
  });

  smallMultiples({
    el: document.querySelector("#withRepeats"),
    data,
    yDomain,
    yTicks,
    repeatAllLines: true,
  });
});
