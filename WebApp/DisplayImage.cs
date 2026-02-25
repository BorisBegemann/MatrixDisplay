using SixLabors.ImageSharp;
using SixLabors.ImageSharp.PixelFormats;
using SixLabors.ImageSharp.Processing;

namespace WebApp;

public class DisplayImage
{
    private readonly ulong[] _whiteMap;
    
    public static DisplayImage FromImage(Image<Rgb24> image)
    {
        ArgumentNullException.ThrowIfNull(image);
        if (image is not { Width: 580, Height: 104 }) throw new ArgumentException("Image must be 580x104 pixels");

        var whiteMap = new ulong[(104 * 580 + 63) / 64];
        image.ProcessPixelRows(accessor => {
            for (var y = 0; y < 104; y++) {
                var row = accessor.GetRowSpan(y);
                var rowOffset = y * 580;
                for (var x = 0; x < 580; x++) {
                    var p = row[x];
                    if (p.R > 128 && p.G > 128 && p.B > 128) {
                        var idx = rowOffset + x;
                        whiteMap[idx >> 6] |= 1UL << (idx & 63);
                    }
                }
            }
        });
        return new DisplayImage(whiteMap);
    }

    private DisplayImage(ulong[] whiteMap)
    {
        _whiteMap = whiteMap ?? throw new ArgumentNullException(nameof(whiteMap));
    }

    private readonly struct SwathInfo
    {
        public readonly int Address, Offset, Height, FourthByte;
        public readonly bool VerticallyInverted;
        public SwathInfo(int a, int o, int h, bool v, int f)
        {
            Address = a; Offset = o; Height = h; VerticallyInverted = v; FourthByte = f;
        }
    }

    private static readonly SwathInfo[] Swaths = {
        new(7, 14, 7, false, 0b11111111),
        new(3, 21, 7, true,  0b11111111),
        new(5, 28, 6, false, 0b00000000),
        new(1, 34, 6, true,  0b00000000),
        new(6, 46, 6, true,  0b00000000),
        new(2, 0,  7, false, 0b11111111),
        new(4, 7,  7, true,  0b11111111),
        new(0, 40, 6, false, 0b00000000)
    };

    public byte[] GetPayload(byte frameBufferIndex) => BuildPayload(frameBufferIndex, false);
    public byte[] GetInvertedPayload(byte frameBufferIndex) => BuildPayload(frameBufferIndex, true);

    private byte[] BuildPayload(byte frameBufferIndex, bool invertImage)
    {
        if (frameBufferIndex > 1) throw new ArgumentOutOfRangeException(nameof(frameBufferIndex));

        const int payloadSize = 8 * 2 * (580 / 4) * 6;
        var serializedImage = new byte[payloadSize];
        var writePos = 0;
        var map = _whiteMap;
        for (var i = 0; i < Swaths.Length; i++)
        {
            ref readonly var swath = ref Swaths[i];
            var height = swath.Height;
            var offset = swath.Offset;
            var verticallyInverted = swath.VerticallyInverted;
            var addr = swath.Address;
            var fourth = (byte)swath.FourthByte;
            var last = (byte)((addr << 3) | (frameBufferIndex << 2) | 3);

            for (var invertPass = 0; invertPass < 2; invertPass++)
            {
                var currentPassInverted = invertPass == 0 ^ invertImage;
                
                for (var x = 0; x < 580; x += 4)
                {
                    var imgX0 = currentPassInverted ? 579 - x : x;
                    var imgX1 = currentPassInverted ? 578 - x : x + 1;
                    var imgX2 = currentPassInverted ? 577 - x : x + 2;
                    var imgX3 = currentPassInverted ? 576 - x : x + 3;

                    byte d0 = 0, d1 = 0, d2 = 0, d3 = 0;
                    for (var y = 0; y < height; y++)
                    {
                        var imgY = currentPassInverted ? 103 - (offset + y) : (offset + y);
                        var imgYOffset = imgY * 580;
                        var bufY = verticallyInverted ? height - 1 - y : y;

                        var idx0 = imgYOffset + imgX0;
                        if ((map[idx0 >> 6] & (1UL << (idx0 & 63))) != 0)
                        {
                            if (bufY == 0) d0 |= 0b11111000;
                            else if (bufY < 4) d0 |= (byte)(1 << (3 - bufY));
                            else d1 |= (byte)(1 << (11 - bufY));
                        }

                        var idx1 = imgYOffset + imgX1;
                        if ((map[idx1 >> 6] & (1UL << (idx1 & 63))) != 0)
                        {
                            if (bufY < 5) d1 |= (byte)(1 << (4 - bufY));
                            else d2 |= (byte)(1 << (12 - bufY));
                        }

                        var idx2 = imgYOffset + imgX2;
                        if ((map[idx2 >> 6] & (1UL << (idx2 & 63))) != 0)
                        {
                            if (bufY < 6) d2 |= (byte)(1 << (5 - bufY));
                            else d3 |= (byte)(1 << (13 - bufY));
                        }

                        var idx3 = imgYOffset + imgX3;
                        if ((map[idx3 >> 6] & (1UL << (idx3 & 63))) != 0)
                        {
                            d3 |= (byte)(1 << (6 - bufY));
                        }
                    }
                    serializedImage[writePos++] = d0;
                    serializedImage[writePos++] = d1;
                    serializedImage[writePos++] = d2;
                    serializedImage[writePos++] = d3;
                    serializedImage[writePos++] = fourth;
                    serializedImage[writePos++] = last;
                }
            }
        }
        return serializedImage;
    }
}