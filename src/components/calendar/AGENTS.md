- Visit-completion consumable deduction lives only in the auto_deduct_required_consumables DB trigger (honours track_consumables, writes stock_transactions); never insert consumption rows here, or stock is deducted twice.

- Auto Adjust uses duration-aware autoAdjustGeometry on the shared time axis; saved OFF is respected so short sequential visits cannot paint over each other.
