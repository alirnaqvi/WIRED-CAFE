import { Suspense } from "react";
import { MenuEditor } from "@/components/menu-editor";
import { ADMIN_ROLES, requirePageUser } from "@/lib/auth";
import { listCategories, listItems, listRecipes } from "@/lib/catalog";
import { listStock } from "@/lib/stock";

export default function MenuPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading the menu…</p>}>
      <MenuBody />
    </Suspense>
  );
}

async function MenuBody() {
  await requirePageUser(ADMIN_ROLES);
  const [categories, items, recipes, stock] = await Promise.all([
    listCategories(),
    listItems(),
    listRecipes(),
    listStock(),
  ]);
  const visible = categories.filter((category) => category.active);
  const visibleIds = new Set(visible.map((category) => category.id));
  return (
    <div className="grid gap-4">
      <h1 className="font-display text-4xl">Menu</h1>
      <MenuEditor
        categories={visible.map((category) => ({
          id: category.id,
          name: category.name,
          kind: category.kind,
          vendorName: category.vendor_name,
          active: category.active,
        }))}
        items={items.filter((item) => visibleIds.has(item.category_id)).map((item) => ({
          id: item.id,
          categoryId: item.category_id,
          name: item.name,
          pricePaisa: item.price_paisa,
          purchasePaisa: item.purchase_paisa,
          vendorName: item.vendor_name,
          active: item.active,
        }))}
        recipes={recipes.map((recipe) => ({
          menuItemId: recipe.menu_item_id,
          inventoryItemId: recipe.inventory_item_id,
          qty: recipe.qty,
        }))}
        stock={stock.filter((item) => item.active).map((item) => ({
          id: item.id,
          name: item.name,
          isCup: item.isCup,
        }))}
      />
    </div>
  );
}
