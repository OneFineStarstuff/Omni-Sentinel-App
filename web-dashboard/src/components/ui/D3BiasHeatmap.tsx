import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';

export const D3BiasHeatmap = ({ data, width = 600, height = 300 }: { data: any[], width?: number, height?: number }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!data || data.length === 0 || !svgRef.current || !containerRef.current) return;

    const { width: containerWidth } = containerRef.current.getBoundingClientRect();
    const w = containerWidth || width;
    const h = height;

    const margin = { top: 30, right: 30, bottom: 50, left: 100 };
    const innerWidth = w - margin.left - margin.right;
    const innerHeight = h - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const rootGroup = svg
      .attr("width", w)
      .attr("height", h)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const myGroups = Array.from(new Set(data.map(d => d.cluster)));
    const myVars = Array.from(new Set(data.map(d => d.path)));

    const x = d3.scaleBand()
      .range([ 0, innerWidth ])
      .domain(myGroups)
      .padding(0.05);
      
    rootGroup.append("g")
      .attr("transform", `translate(0, ${innerHeight})`)
      .call(d3.axisBottom(x).tickSize(0))
      .select(".domain").remove();
      
    rootGroup.selectAll("text")
      .attr("color", "#94a3b8")
      .attr("font-family", "monospace")
      .attr("font-size", "10px");

    const y = d3.scaleBand()
      .range([ innerHeight, 0 ])
      .domain(myVars)
      .padding(0.05);
      
    rootGroup.append("g")
      .call(d3.axisLeft(y).tickSize(0))
      .select(".domain").remove();

    const myColor = d3.scaleSequential()
      .interpolator(d3.interpolateYlOrRd)
      .domain([0, 100]);

    const tooltip = d3.select(containerRef.current)
      .append("div")
      .style("opacity", 0)
      .attr("class", "absolute bg-slate-900 border border-slate-700 text-slate-200 text-xs font-mono p-2 rounded pointer-events-none")
      .style("z-index", "10");

    const mouseover = function(this: any, event: any, d: any) {
      tooltip.style("opacity", 1);
      d3.select(this)
        .style("stroke", "#06b6d4")
        .style("opacity", 1);
    }
    const mousemove = function(event: any, d: any) {
      tooltip
        .html(`Cluster: ${d.cluster}<br>Path: ${d.path}<br>Bias Score: ${d.value}`)
        .style("left", (event.pageX + 15) + "px")
        .style("top", (event.pageY - 15) + "px")
    }
    const mouseleave = function(this: any, event: any, d: any) {
      tooltip.style("opacity", 0);
      d3.select(this)
        .style("stroke", "none")
        .style("opacity", 0.8);
    }

    rootGroup.selectAll()
      .data(data, function(d: any) { return d.cluster+':'+d.path; })
      .join("rect")
      .attr("x", (d: any) => x(d.cluster) as number)
      .attr("y", (d: any) => y(d.path) as number)
      .attr("rx", 4)
      .attr("ry", 4)
      .attr("width", x.bandwidth() )
      .attr("height", y.bandwidth() )
      .style("fill", (d: any) => myColor(d.value))
      .style("stroke-width", 2)
      .style("stroke", "none")
      .style("opacity", 0)
      .on("mouseover", mouseover)
      .on("mousemove", mousemove)
      .on("mouseleave", mouseleave)
      .transition()
      .duration(800)
      .delay((d, i) => i * 20)
      .style("opacity", 0.8);

  }, [data, width, height]);

  return (
    <div ref={containerRef} className="w-full h-full min-h-[300px] relative">
      <svg ref={svgRef}></svg>
    </div>
  );
};
