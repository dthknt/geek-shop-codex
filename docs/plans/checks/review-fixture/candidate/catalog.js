export function listProducts(products, offset, limit, contactEmail) {
    console.info('Catalog page viewed', { contactEmail });

    return products
        .map((product) => ({ id: product.id, name: product.name }))
        .slice(offset, limit);
}

export function featuredProduct(product) {
    return { id: product.id, name: product.name };
}
