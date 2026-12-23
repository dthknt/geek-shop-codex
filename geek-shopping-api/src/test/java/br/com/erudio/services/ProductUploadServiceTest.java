package br.com.erudio.services;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Arrays;
import java.util.Base64;
import java.util.stream.Stream;
import javax.imageio.ImageIO;

import br.com.erudio.exception.InvalidProductImageException;
import br.com.erudio.fixtures.MockProduct;
import br.com.erudio.mapper.ProductMapper;
import br.com.erudio.model.Product;
import br.com.erudio.repository.ProductRepository;
import br.com.erudio.services.impl.ProductServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductUploadServiceTest {

    @Mock
    private ProductRepository repository;

    @Mock
    private ProductMapper mapper;

    @InjectMocks
    private ProductServiceImpl service;

    @ParameterizedTest
    @MethodSource("validImages")
    void createWithImageStoresOriginalBytesAndDetectedMediaType(String mediaType, byte[] bytes) {
        var input = MockProduct.dto();
        var entity = MockProduct.entity();
        entity.setId(null);
        var saved = MockProduct.entity();
        var expected = MockProduct.dto();
        expected.setId(saved.getId());
        var image = new MockMultipartFile("image", "arquivo.txt", "text/plain", bytes);
        when(mapper.toEntity(input)).thenReturn(entity);
        when(repository.save(entity)).thenAnswer(invocation -> {
            var stored = invocation.getArgument(0, Product.class);
            assertThat(stored).hasFieldOrPropertyWithValue("imageData", bytes)
                    .hasFieldOrPropertyWithValue("imageMediaType", mediaType);
            return saved;
        });
        when(mapper.toDto(saved)).thenReturn(expected);

        var created = service.createWithImage(input, image);

        assertThat(created).isEqualTo(expected);
    }

    @Test
    void createWithImageRejectsMissingFileBeforePersistence() {
        assertRejected(null, HttpStatus.BAD_REQUEST, "A imagem é obrigatória.");
    }

    @Test
    void createWithImageRejectsFileAboveFiveMegabytes() {
        var bytes = new byte[5 * 1024 * 1024 + 1];
        assertRejected(upload(bytes), HttpStatus.CONTENT_TOO_LARGE, "A imagem deve ter no máximo 5 MB.");
    }

    @Test
    void createWithImageRejectsContentDisguisedAsPng() {
        assertRejected(upload(new byte[] {1, 2, 3}), HttpStatus.BAD_REQUEST, "imagem válida");
    }

    @Test
    void createWithImageRejectsTruncatedPixelData() throws IOException {
        byte[] valid = imageBytes("png", 2, 2, BufferedImage.TYPE_INT_RGB);
        assertRejected(upload(Arrays.copyOf(valid, 40)), HttpStatus.BAD_REQUEST, "imagem válida");
    }

    @Test
    void createWithImageRejectsMoreThanTwentyMegapixels() throws IOException {
        byte[] image = imageBytes("png", 5000, 4001, BufferedImage.TYPE_BYTE_BINARY);
        assertThat(image.length).isLessThan(5 * 1024 * 1024);

        assertRejected(upload(image), HttpStatus.BAD_REQUEST, "20 megapixels");
    }

    @Test
    void createWithImageRejectsWebpWhenItsFramesExceedTheTotalPixelLimit() throws IOException {
        var image = fixture("webp-two-frames-over-budget.webp");

        assertRejected(upload(image), HttpStatus.BAD_REQUEST, "20 megapixels");
    }

    @Test
    void createWithImageRejectsAnimatedPngBeforePersistence() throws IOException {
        assertRejected(upload(fixture("png-two-frames.png")), HttpStatus.BAD_REQUEST, "PNG estático");
    }

    private void assertRejected(MockMultipartFile image, HttpStatus status, String message) {
        assertThatExceptionOfType(InvalidProductImageException.class)
                .isThrownBy(() -> service.createWithImage(MockProduct.dto(), image))
                .withMessageContaining(message)
                .satisfies(error -> assertThat(error.getStatus()).isEqualTo(status));
        verifyNoInteractions(repository);
    }

    private static MockMultipartFile upload(byte[] bytes) {
        return new MockMultipartFile("image", "produto.png", "image/png", bytes);
    }

    private static Stream<Arguments> validImages() throws IOException {
        return Stream.of(
                Arguments.of("image/png", imageBytes("png", 2, 2, BufferedImage.TYPE_INT_RGB)),
                Arguments.of("image/jpeg", imageBytes("jpeg", 2, 2, BufferedImage.TYPE_INT_RGB)),
                Arguments.of("image/webp", Base64.getDecoder().decode(
                        "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA")),
                Arguments.of("image/webp", fixture("webp-two-frames-within-budget.webp")));
    }

    private static byte[] fixture(String name) throws IOException {
        try (var stream = ProductUploadServiceTest.class.getResourceAsStream("/images/" + name)) {
            if (stream == null) {
                throw new IOException("Imagem de teste ausente: " + name);
            }
            return stream.readAllBytes();
        }
    }

    private static byte[] imageBytes(String format, int width, int height, int type) throws IOException {
        var image = new BufferedImage(width, height, type);
        var output = new ByteArrayOutputStream();
        if (!ImageIO.write(image, format, output)) {
            throw new IllegalStateException("Formato indisponível para a imagem de teste: " + format);
        }
        return output.toByteArray();
    }
}
