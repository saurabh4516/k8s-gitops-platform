import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const products = [
  { name: "Sunday Ceramic Mug", category: "Home", slug: "home", description: "A hand-finished stoneware mug for slow mornings and one more cup.", price: 24, inventory: 24 },
  { name: "Soft Landing Throw", category: "Home", slug: "home", description: "A cozy, easy-care cotton throw made for the end of a long day.", price: 68, inventory: 12 },
  { name: "Everyday Canvas Tote", category: "Accessories", slug: "accessories", description: "A sturdy, roomy carryall that goes from the market to everywhere else.", price: 32, inventory: 30 },
  { name: "Little Ritual Candle", category: "Wellness", slug: "wellness", description: "A clean-burning soy candle with warm cedar and a hint of citrus.", price: 28, inventory: 18 }
];

async function seed() {
  for (const product of products) {
    const category = await prisma.category.upsert({
      where: { slug: product.slug },
      update: { name: product.category },
      create: { name: product.category, slug: product.slug }
    });
    const existing = await prisma.product.findFirst({ where: { name: product.name } });
    if (!existing) {
      await prisma.product.create({
        data: {
          name: product.name,
          description: product.description,
          price: product.price,
          inventory: product.inventory,
          categoryId: category.id
        }
      });
    }
  }
}

seed()
  .catch(error => {
    console.error("Database seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
