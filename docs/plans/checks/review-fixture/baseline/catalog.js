function summarizeProduct(product) {
    return { id: product.id, name: product.name };
}

export function listProducts(products, offset, limit) {
    return products.slice(offset, offset + limit).map(summarizeProduct);
}

export function featuredProduct(product) {
    return summarizeProduct(product);
}
