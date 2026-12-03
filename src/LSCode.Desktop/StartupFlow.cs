using System.Diagnostics;
using System.Windows;
using System.Windows.Media;

namespace LSCode.Desktop;

internal sealed class StartupFlow : FrameworkElement
{
    private const int TrailLimit = 12;
    private const double FadeMilliseconds = 840;
    private readonly List<(Point Position, double Time)> trail = new(TrailLimit);
    private readonly Pen[] pens = Enumerable.Range(0, 16).Select(level =>
    {
        var pen = new Pen(new SolidColorBrush(Color.FromArgb((byte)(32 + level * 12), 180, 247, 255)),
            1 + level * .045)
        {
            StartLineCap = PenLineCap.Round,
            EndLineCap = PenLineCap.Round
        };
        pen.Freeze();
        return pen;
    }).ToArray();
    private readonly Stopwatch clock = Stopwatch.StartNew();
    private Point? cursor, target;
    private double previousTime;
    private bool rendering;

    public StartupFlow()
    {
        IsHitTestVisible = false;
        Unloaded += (_, _) => Stop();
    }

    public void Follow(Point position)
    {
        if (!SystemParameters.ClientAreaAnimation || SystemParameters.HighContrast) return;
        target = position;
        cursor ??= position;
        if (rendering) return;
        rendering = true;
        previousTime = clock.Elapsed.TotalMilliseconds;
        CompositionTarget.Rendering += OnFrame;
    }

    private void OnFrame(object? sender, EventArgs e)
    {
        if (!SystemParameters.ClientAreaAnimation || SystemParameters.HighContrast)
        {
            Stop();
            return;
        }
        var now = clock.Elapsed.TotalMilliseconds;
        if (cursor is Point current && target is Point next)
        {
            current += (next - current) * (1 - Math.Exp(-Math.Min(48, now - previousTime) / 34));
            cursor = current;
            if (trail.Count == 0 || (current - trail[^1].Position).LengthSquared >= 81)
            {
                if (trail.Count == TrailLimit) trail.RemoveAt(0);
                trail.Add((current, now));
            }
            if ((current - next).LengthSquared < .5625) target = null;
        }
        previousTime = now;
        trail.RemoveAll(sample => now - sample.Time >= FadeMilliseconds);
        if (trail.Count == 0 && target == null) Stop();
        else InvalidateVisual();
    }

    private void Stop()
    {
        if (rendering) CompositionTarget.Rendering -= OnFrame;
        rendering = false;
        trail.Clear();
        cursor = target = null;
        InvalidateVisual();
    }

    protected override void OnRender(DrawingContext drawingContext)
    {
        if (SystemParameters.HighContrast) return;
        var spacing = Math.Max(24, Math.Sqrt(ActualWidth * ActualHeight / 900));
        for (var y = spacing / 2; y < ActualHeight; y += spacing)
        for (var x = spacing / 2; x < ActualWidth; x += spacing)
        {
            var phase = x * 4.73 + y * 8.31;
            var point = new Point(x + Math.Sin(phase) * 5, y + Math.Cos(phase) * 5);
            var flow = new Vector();
            var weight = 0d;
            foreach (var sample in trail)
            {
                var offset = point - sample.Position;
                if (offset.LengthSquared >= 180 * 180) continue;
                var distance = offset.Length;
                var edge = Math.Max(0, 1 - Math.Abs(distance - 66) / 114);
                var life = Math.Max(0, 1 - (previousTime - sample.Time) / FadeMilliseconds);
                var wave = edge * edge * (3 - 2 * edge) * life * life;
                flow += new Vector(offset.X * .84 - offset.Y * .54, offset.Y * .84 + offset.X * .54)
                    * (wave / Math.Max(18, distance));
                weight += wave;
            }
            flow /= 1 + weight;
            point += flow * 9;
            var dash = new Vector(Math.Cos(phase) * 1.1, Math.Sin(phase) * 1.1) + flow * 13;
            var level = (int)Math.Round((1 - Math.Exp(-weight * .8)) * (pens.Length - 1));
            drawingContext.DrawLine(pens[level], point, point + dash);
        }
    }
}
