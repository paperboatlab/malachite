# svgplot.py: a plot without any package, an object that draws itself as SVG (`Plot(rows)`).
class Plot:
    def __init__(self, xy, w=640, h=200):
        self.xy, self.w, self.h = xy, w, h
    def _repr_svg_(self):
        xs = [x for x, _ in self.xy]; ys = [y for _, y in self.xy]
        sx = lambda x: 40 + (x - min(xs)) / (max(xs) - min(xs)) * (self.w - 50)
        sy = lambda y: self.h - 20 - (y - min(ys)) / (max(ys) - min(ys)) * (self.h - 30)
        pts = " ".join(f"{sx(x):.1f},{sy(y):.1f}" for x, y in self.xy)
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}">'
                f'<line x1="40" x2="{self.w - 10}" y1="{sy(5):.1f}" y2="{sy(5):.1f}" stroke="#05a5b3" stroke-dasharray="5 4"/>'
                f'<polyline points="{pts}" fill="none" stroke="#417565" stroke-width="1.8"/></svg>')
