import { error } from "@sveltejs/kit";
import { productBySlug } from "#lib/products";

export function load({ params }: { params: { slug: string } }) {
  const product = productBySlug(params.slug);
  if (!product) error(404, "That page doesn't exist");
  return { product };
}
