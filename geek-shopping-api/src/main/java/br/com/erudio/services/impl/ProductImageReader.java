/* Lê o upload com limite de tamanho e identifica o formato pelos dados da imagem. */
package br.com.erudio.services.impl;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;

import br.com.erudio.exception.InvalidProductImageException;
import br.com.erudio.repository.projection.ProductImage;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;

final class ProductImageReader {

    private static final int MAX_IMAGE_BYTES = 5 * 1024 * 1024;
    private static final int MAX_IMAGE_MEGAPIXELS = 20;
    private static final long MAX_IMAGE_PIXELS = MAX_IMAGE_MEGAPIXELS * 1_000_000L;
    private static final int PNG_SIGNATURE_SIZE = 8;
    private static final int PNG_ANIMATION_CONTROL = 0x6163544C;
    private static final int PNG_IMAGE_DATA = 0x49444154;

    private ProductImageReader() {}

    static ProductImage read(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new InvalidProductImageException(HttpStatus.BAD_REQUEST, "A imagem é obrigatória.");
        }
        if (file.getSize() > MAX_IMAGE_BYTES) {
            throw imageTooLarge();
        }
        try (var input = file.getInputStream()) {
            byte[] data = input.readNBytes(MAX_IMAGE_BYTES + 1);
            if (data.length > MAX_IMAGE_BYTES) {
                throw imageTooLarge();
            }
            return new ProductImage(data, readMediaType(data));
        } catch (IOException ex) {
            throw invalidImage();
        }
    }

    private static String readMediaType(byte[] data) throws IOException {
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(data))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) {
                throw invalidImage();
            }
            var reader = readers.next();
            try {
                String mediaType = switch (reader.getFormatName().toUpperCase(Locale.ROOT)) {
                    case "JPEG" -> "image/jpeg";
                    case "PNG" -> {
                        validateStaticPng(data);
                        yield "image/png";
                    }
                    case "WEBP" -> "image/webp";
                    default -> throw invalidImage();
                };
                reader.setInput(input, false, true);
                var warning = new AtomicBoolean();
                reader.addIIOReadWarningListener((source, message) -> warning.set(true));
                int imageCount = reader.getNumImages(true);
                if (imageCount < 1) {
                    throw invalidImage();
                }
                long remainingPixels = MAX_IMAGE_PIXELS;
                for (int index = 0; index < imageCount; index++) {
                    remainingPixels -= validateFrame(reader, index, remainingPixels);
                }
                if (warning.get()) {
                    throw invalidImage();
                }
                return mediaType;
            } catch (IllegalArgumentException | IndexOutOfBoundsException ex) {
                throw invalidImage();
            } finally {
                reader.dispose();
            }
        }
    }

    private static void validateStaticPng(byte[] data) {
        var chunks = ByteBuffer.wrap(data).position(PNG_SIGNATURE_SIZE);
        while (chunks.remaining() >= 3 * Integer.BYTES) {
            int length = chunks.getInt();
            int type = chunks.getInt();
            if (length < 0 || length > chunks.remaining() - Integer.BYTES) {
                throw invalidImage();
            }
            if (type == PNG_ANIMATION_CONTROL) {
                throw new InvalidProductImageException(HttpStatus.BAD_REQUEST,
                        "Envie um PNG estático ou uma animação em WebP.");
            }
            if (type == PNG_IMAGE_DATA) {
                return;
            }
            chunks.position(chunks.position() + length + Integer.BYTES);
        }
        throw invalidImage();
    }

    private static long validateFrame(ImageReader reader, int index, long remainingPixels) throws IOException {
        int width = reader.getWidth(index);
        int height = reader.getHeight(index);
        if (width <= 0 || height <= 0) {
            throw invalidImage();
        }
        long pixels = (long) width * height;
        if (pixels > remainingPixels) {
            throw new InvalidProductImageException(
                    HttpStatus.BAD_REQUEST,
                    "A imagem deve ter no máximo %d megapixels somando todos os quadros."
                            .formatted(MAX_IMAGE_MEGAPIXELS));
        }
        var parameters = reader.getDefaultReadParam();
        int step = Math.max(1, Math.max(width, height) / 1024);
        parameters.setSourceSubsampling(step, step, 0, 0);
        reader.read(index, parameters).flush();
        return pixels;
    }

    private static InvalidProductImageException invalidImage() {
        return new InvalidProductImageException(
                HttpStatus.BAD_REQUEST, "Envie uma imagem válida no formato JPEG, PNG ou WebP.");
    }

    private static InvalidProductImageException imageTooLarge() {
        return new InvalidProductImageException(
                HttpStatus.CONTENT_TOO_LARGE, "A imagem deve ter no máximo 5 MB.");
    }
}
