using System.IO;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.PixelFormats;
using WebApp;

namespace ImageTests;

public class ImageConversionBlackBoxTest
{
    private static readonly string[] ImageFiles = new[]
    {
        "chess1.png",
        "horiz.png",
        "init.png",
        "poop.png",
        "test.png",
        "vert.png",
        "weinfelden.png",
        "white.png"
    };

    private static string SolutionRoot => Path.GetFullPath(Path.Combine(TestContext.CurrentContext.TestDirectory, "..", "..", "..", ".."));
    private static string WebAppImagesPath => Path.Combine(SolutionRoot, "WebApp", "wwwroot", "img");
    private static string TestImagesPath => Path.Combine(SolutionRoot, "ImageTests", "Images");
    private static string BaselinesPath => Path.Combine(SolutionRoot, "ImageTests", "Baselines");

    [OneTimeSetUp]
    public void EnsureAssets()
    {
        Directory.CreateDirectory(TestImagesPath);
        Directory.CreateDirectory(BaselinesPath);

        foreach (var file in ImageFiles)
        {
            var src = Path.Combine(WebAppImagesPath, file);
            var dst = Path.Combine(TestImagesPath, file);
            if (!File.Exists(dst))
            {
                File.Copy(src, dst, overwrite: true);
            }

            var baselineFile = Path.Combine(BaselinesPath, Path.ChangeExtension(file, ".bin")!);
            if (!File.Exists(baselineFile))
            {
                using var image = Image.Load<Rgb24>(src);
                var di = DisplayImage.FromImage(image);
                var payload = di.GetPayload(0);
                File.WriteAllBytes(baselineFile, payload);
            }
        }
    }

    [Test]
    public void Chess1_Image_Converts_To_Known_Baseline()
        => AssertImageMatchesBaseline("chess1.png");

    [Test]
    public void Horiz_Image_Converts_To_Known_Baseline()
        => AssertImageMatchesBaseline("horiz.png");

    [Test]
    public void Init_Image_Converts_To_Known_Baseline()
        => AssertImageMatchesBaseline("init.png");

    [Test]
    public void Poop_Image_Converts_To_Known_Baseline()
        => AssertImageMatchesBaseline("poop.png");

    [Test]
    public void Test_Image_Converts_To_Known_Baseline()
        => AssertImageMatchesBaseline("test.png");

    [Test]
    public void Vert_Image_Converts_To_Known_Baseline()
        => AssertImageMatchesBaseline("vert.png");

    [Test]
    public void Weinfelden_Image_Converts_To_Known_Baseline()
        => AssertImageMatchesBaseline("weinfelden.png");

    [Test]
    public void White_Image_Converts_To_Known_Baseline()
        => AssertImageMatchesBaseline("white.png");

    private static void AssertImageMatchesBaseline(string fileName)
    {
        var imagePath = Path.Combine(TestImagesPath, fileName);
        var baselinePath = Path.Combine(BaselinesPath, Path.ChangeExtension(fileName, ".bin")!);

        if (!File.Exists(imagePath))
        {
            Assert.Fail($"Missing test image copy: {imagePath}. Run the explicit generator test to create test assets.");
        }
        if (!File.Exists(baselinePath))
        {
            Assert.Fail($"Missing baseline file: {baselinePath}. Run the explicit generator test to create test assets.");
        }

        using var image = Image.Load<Rgb24>(imagePath);
        var di = DisplayImage.FromImage(image);
        var actual = di.GetPayload(0);
        var expected = File.ReadAllBytes(baselinePath);

        Assert.That(actual, Is.EqualTo(expected), $"Payload mismatch for {fileName}");
    }
}