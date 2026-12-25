import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { chosenBranchesQuery, searchOptionsQuery } from '@/api/queries';
import type { SearchPage, ShopBrand } from '@/api/types';
import { usePlace } from '@/hooks/usePlace';
import { useShops } from '@/hooks/useShops';
import { DEPARTMENTS, departmentName } from '@/lib/departments';
import { branchName, plural, tidy } from '@/lib/format';
import {
  CLEAR,
  countFilters,
  describePrice,
  type Filters,
  hasPrice,
  priceRanges,
  SORTS,
  sortName,
  toggleAll,
} from '@/lib/search';
import { fonts, radius, space, themed, useColors } from '@/theme';
import { BranchFilter } from './BranchFilter';
import { BrandLogo } from './BrandLogo';
import { Button } from './Button';
import { Icon } from './Icon';
import { OptionList } from './OptionList';
import { Segmented } from './Segmented';
import { Sheet } from './Sheet';
import { Text } from './Text';
import { Toggle } from './Toggle';

interface Props {
  filters: Filters;
  onChange: (change: Partial<Filters>) => void;
  marks: SearchPage['priceMarks'];
}

type GroupId =
  | 'sort'
  | 'where'
  | 'department'
  | 'categories'
  | 'brands'
  | 'shops'
  | 'stores'
  | 'price';

const TITLES: Record<GroupId, string> = {
  sort: 'Ordenar por',
  where: 'Dónde comprar',
  department: 'Rubro',
  categories: 'Categoría',
  brands: 'Marca',
  shops: 'Local',
  stores: 'Sucursal',
  price: 'Precio',
};

// Las opciones de cada filtro. En el celular van en un panel y en la compu, al
// costado de los resultados.
function useGroups({ filters, onChange, marks }: Props, first?: number) {
  const { data } = useQuery(searchOptionsQuery(filters));
  const { here = [] } = useShops();
  const place = usePlace();
  const { data: branches = [] } = useQuery(
    chosenBranchesQuery(filters.stores, place),
  );
  const isChosen = (shop: ShopBrand) =>
    shop.chainIds.every((id) => filters.chains.includes(id));
  const departments = DEPARTMENTS.filter(
    ({ id }) => id === filters.department || data?.departments.includes(id),
  );

  const groups: Partial<Record<GroupId, ReactNode>> = {
    sort: (
      <OptionList
        options={SORTS}
        isSelected={(id) => id === filters.sort}
        onToggle={(sort) => onChange({ sort })}
      />
    ),
    // Sin ubicación, solo hay tiendas online
    where: place.point !== null && (
      <Segmented
        label={TITLES.where}
        options={[
          { id: 'all', label: 'Todo' },
          { id: 'near', label: 'Cerca' },
          { id: 'online', label: 'Online' },
        ]}
        selected={filters.where ?? 'all'}
        onSelect={(id) =>
          onChange({
            where: id === 'all' ? null : id,
            // Una sucursal elegida manda: si queda, esto no haría nada
            stores: [],
          })
        }
      />
    ),
    department: departments.length > 0 && (
      <OptionList
        options={departments.map(({ id, name, icon }) => ({
          id,
          label: name,
          picture: <Icon name={icon} size={22} />,
        }))}
        first={first}
        isSelected={(id) => id === filters.department}
        onToggle={(id) =>
          onChange({
            department: id === filters.department ? null : id,
            // Las de otro rubro ya no traen nada
            categories: [],
          })
        }
      />
    ),
    categories: data && data.categories.length > 0 && (
      <OptionList
        isMulti
        searchLabel="Buscá una categoría"
        options={data.categories.map(({ id, name }) => ({ id, label: name }))}
        first={first}
        isSelected={(id) => filters.categories.includes(id)}
        onToggle={(id) =>
          onChange({ categories: toggleAll(filters.categories, [id]) })
        }
      />
    ),
    brands: data && data.brands.length > 0 && (
      <OptionList
        isMulti
        searchLabel="Buscá una marca"
        options={data.brands.map(({ id, name }) => ({
          id,
          label: tidy(name),
        }))}
        first={first}
        isSelected={(id) => filters.brands.includes(id)}
        onToggle={(id) => onChange({ brands: toggleAll(filters.brands, [id]) })}
      />
    ),
    shops: here.length > 0 && (
      <OptionList
        isMulti
        searchLabel="Buscá un local"
        options={here.map((shop) => ({
          id: shop.name,
          label: shop.name,
          picture: <BrandLogo name={shop.name} size={28} />,
        }))}
        first={first}
        isSelected={(name) =>
          here.some((shop) => shop.name === name && isChosen(shop))
        }
        onToggle={(name) => {
          const shop = here.find((one) => one.name === name);
          if (shop) {
            onChange({
              chains: toggleAll(filters.chains, shop.chainIds),
              stores: [],
            });
          }
        }}
      />
    ),
    stores: <BranchFilter {...{ filters, onChange, first }} />,
    price: <PriceFilter {...{ filters, onChange, marks }} />,
  };

  // Lo que dice cada botón cuando ya se eligió algo
  const chosenShops = here.filter(isChosen).map(({ name }) => name);
  const nameOf = (list: { id: number; name: string }[] = [], ids: number[]) =>
    list.filter(({ id }) => ids.includes(id)).map(({ name }) => tidy(name));
  const chosen: Partial<Record<GroupId, string>> = {
    department: filters.department
      ? departmentName(filters.department)
      : undefined,
    categories: summarize(
      nameOf(data?.categories, filters.categories),
      filters.categories.length,
      'categorías',
    ),
    brands: summarize(
      nameOf(data?.brands, filters.brands),
      filters.brands.length,
      'marcas',
    ),
    shops: summarize(chosenShops, chosenShops.length, 'locales'),
    stores: summarize(
      branches
        .filter(({ id }) => filters.stores.includes(id))
        .map(({ chain, address }) => branchName(chain, address)),
      filters.stores.length,
      'sucursales',
    ),
    price: hasPrice(filters) ? describePrice(filters) : undefined,
    where:
      filters.where === 'near'
        ? 'Cerca'
        : filters.where === 'online'
          ? 'Online'
          : undefined,
  };
  return { groups, chosen };
}

// "Sancor", "3 marcas"
const summarize = (names: string[], count: number, many: string) =>
  count === 0
    ? undefined
    : count === 1 && names.length === 1
      ? names[0]
      : `${count} ${many}`;

const BAR = [
  'department',
  'categories',
  'brands',
  'shops',
  'stores',
  'price',
  'where',
] as const;

// En el celular: una fila de botones, y cada uno abre sus opciones
export function FilterBar({ total, ...props }: Props & { total?: number }) {
  const { filters, onChange } = props;
  const { groups, chosen } = useGroups(props);
  const [open, setOpen] = useState<GroupId | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.bar}
        contentContainerStyle={styles.barContent}
      >
        <Toggle
          icon="sort-variant"
          label={
            filters.sort === 'relevant' ? 'Ordenar' : sortName(filters.sort)
          }
          isOn={filters.sort !== 'relevant'}
          onPress={() => setOpen('sort')}
          opens
        />
        <Toggle
          icon="tag-outline"
          label="Rebajados"
          isOn={filters.onlyOffers}
          onPress={() => onChange({ onlyOffers: !filters.onlyOffers })}
        />
        {BAR.map(
          (id) =>
            groups[id] && (
              <Toggle
                key={id}
                label={chosen[id] ?? TITLES[id]}
                isOn={chosen[id] !== undefined}
                onPress={() => setOpen(id)}
                opens
              />
            ),
        )}
        {countFilters(filters) > 0 && (
          <Toggle
            icon="close"
            label="Borrar filtros"
            isOn={false}
            onPress={() => onChange(CLEAR)}
          />
        )}
      </ScrollView>
      {open && (
        <Sheet
          title={TITLES[open]}
          onClose={close}
          footer={
            <View style={styles.apply}>
              <Button
                label={
                  total === undefined
                    ? 'Ver resultados'
                    : total === 0
                      ? 'No hay nada así'
                      : `Ver ${plural(total, 'producto', 'productos')}`
                }
                onPress={close}
              />
            </View>
          }
        >
          {groups[open]}
        </Sheet>
      )}
    </>
  );
}

const SIDE = [
  'where',
  'price',
  'department',
  'categories',
  'brands',
  'shops',
  'stores',
] as const;

// En la compu: todos los filtros a la vista, al costado
export function FilterSide(props: Props) {
  const { filters, onChange } = props;
  const { groups } = useGroups(props, 6);
  const themedStyles = useStyles();
  return (
    <View style={styles.side} role="region" aria-label="Filtros">
      <Toggle
        icon="tag-outline"
        label="Solo lo rebajado"
        isOn={filters.onlyOffers}
        onPress={() => onChange({ onlyOffers: !filters.onlyOffers })}
      />
      {countFilters(filters) > 0 && (
        <Toggle
          icon="close"
          label="Borrar filtros"
          isOn={false}
          onPress={() => onChange(CLEAR)}
        />
      )}
      {SIDE.map(
        (id) =>
          groups[id] && (
            <View key={id} style={themedStyles.group}>
              <Text variant="strong" accessibilityRole="header">
                {TITLES[id]}
              </Text>
              {groups[id]}
            </View>
          ),
      )}
    </View>
  );
}

// Tres precios de un toque, o los que se escriban
function PriceFilter({ filters, onChange, marks }: Props) {
  const ranges = priceRanges(marks);
  return (
    <View style={styles.price}>
      {ranges.length > 0 && (
        <OptionList
          options={ranges.map(({ label }) => ({ id: label, label }))}
          isSelected={(id) =>
            ranges.some(
              ({ label, min, max }) =>
                label === id && min === filters.min && max === filters.max,
            )
          }
          onToggle={(id) => {
            const range = ranges.find(({ label }) => label === id);
            if (!range) return;
            const isOn = range.min === filters.min && range.max === filters.max;
            onChange(
              isOn
                ? { min: null, max: null }
                : { min: range.min, max: range.max },
            );
          }}
        />
      )}
      <View style={styles.limits}>
        <PriceInput
          label="Desde"
          cents={filters.min}
          onChange={(min) => onChange({ min })}
        />
        <PriceInput
          label="Hasta"
          cents={filters.max}
          onChange={(max) => onChange({ max })}
        />
      </View>
    </View>
  );
}

function PriceInput({
  label,
  cents,
  onChange,
}: {
  label: string;
  cents: number | null;
  onChange: (cents: number | null) => void;
}) {
  const colors = useColors();
  const themedStyles = useStyles();
  const saved = cents === null ? '' : String(Math.round(cents / 100));
  // Se aplica al terminar de escribir: a mitad de camino, "5" no es "5.000"
  const [draft, setDraft] = useState<string | null>(null);
  const apply = () => {
    if (draft === null) return;
    onChange(draft === '' ? null : Number(draft) * 100);
    setDraft(null);
  };
  return (
    <View style={styles.limit}>
      <Text variant="small">{label}</Text>
      <View style={themedStyles.amount}>
        <Text color="soft">$</Text>
        <TextInput
          accessibilityLabel={`${label}, en pesos`}
          value={draft ?? saved}
          onChangeText={(text) => setDraft(text.replace(/\D/g, '').slice(0, 9))}
          onBlur={apply}
          onSubmitEditing={apply}
          inputMode="numeric"
          returnKeyType="done"
          maxFontSizeMultiplier={1.3}
          selectionColor={colors.sun}
          style={themedStyles.input}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0 },
  barContent: { paddingHorizontal: space.l, gap: space.s },
  apply: { flex: 1 },
  side: { width: 252, gap: space.s, alignItems: 'stretch' },
  price: { gap: space.m },
  limits: { flexDirection: 'row', gap: space.m },
  limit: { flex: 1, gap: space.xs },
});

const useStyles = themed((colors) => ({
  group: {
    gap: space.s,
    paddingTop: space.m,
    marginTop: space.s,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  amount: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.m,
    borderRadius: radius.m,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  input: {
    flex: 1,
    minWidth: 0,
    alignSelf: 'stretch',
    fontFamily: fonts.textSemi,
    fontSize: 16,
    color: colors.ink,
    outlineStyle: 'none' as never,
  },
}));
