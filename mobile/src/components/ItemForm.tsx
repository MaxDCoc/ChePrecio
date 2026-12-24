import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brandsQuery, categoriesQuery } from '@/api/queries';
import type {
  CategoryResult,
  EndReason,
  NamedItem,
  OwnedItem,
} from '@/api/types';
import { useDebounced } from '@/hooks/useDebounced';
import { useRemoveItem, useSaveItem } from '@/hooks/useItems';
import { tidy } from '@/lib/format';
import { success } from '@/lib/haptics';
import { MAX_YEARS_WITH_MONTHS, REASONS } from '@/lib/items';
import { MAX_WIDTH, space, themed } from '@/theme';
import { Button } from './Button';
import { Card } from './Card';
import { CategoryPlate } from './Tiles';
import { Chips } from './Chips';
import { Field } from './Field';
import { Message } from './Message';
import { OptionList } from './OptionList';
import { goBack, Page } from './Page';
import { ProductImage } from './ProductImage';
import { Segmented } from './Segmented';
import { Grid } from './Shelf';
import { SkeletonRows } from './Skeleton';
import { Text } from './Text';

interface Start {
  productId?: string;
  category: NamedItem;
  brand: NamedItem | null;
  name: string;
  imageUrl: string | null;
}

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 41 }, (_, years) => ({
  id: years,
  label: years === 0 ? 'Menos de 1' : String(years),
}));
const MONTHS = Array.from({ length: 12 }, (_, months) => ({
  id: months,
  label: String(months),
}));
const LAST_YEARS = Array.from({ length: 31 }, (_, ago) => ({
  id: THIS_YEAR - ago,
  label: ago === 0 ? 'Este año' : String(THIS_YEAR - ago),
}));
// La marca que nadie se acuerda, o que no está
const NO_BRAND = 0;

// Cuánto duró algo: qué es, si sigue andando y cuánto tiempo
export function ItemForm({ item, start }: { item?: OwnedItem; start?: Start }) {
  const [chosen, setChosen] = useState<CategoryResult | null>(null);
  const [brandId, setBrandId] = useState<number | null>(
    start ? (start.brand?.id ?? NO_BRAND) : null,
  );
  const [isWorking, setIsWorking] = useState<boolean | null>(
    item ? item.end === null : null,
  );
  const [years, setYears] = useState<number | null>(
    item ? Math.floor(item.months / 12) : null,
  );
  const [months, setMonths] = useState(item ? item.months % 12 : 0);
  const [reason, setReason] = useState<EndReason | null>(
    item?.end?.reason ?? null,
  );
  const [endYear, setEndYear] = useState(item?.end?.year ?? THIS_YEAR);
  const save = useSaveItem(item?.id);

  const category = start?.category ?? chosen;
  if (!category) return <CategoryChoice onChoose={setChosen} />;
  const hasMonths = years !== null && years <= MAX_YEARS_WITH_MONTHS;
  const isReady =
    brandId !== null &&
    isWorking !== null &&
    years !== null &&
    (isWorking || reason !== null);
  const send = () => {
    if (!isReady) return;
    save.mutate(
      {
        productId: start?.productId ?? null,
        categoryId: category.id,
        brandId: start?.productId || brandId === NO_BRAND ? null : brandId,
        months: years * 12 + (hasMonths ? months : 0),
        end: isWorking || !reason ? null : { year: endYear, reason },
      },
      {
        onSuccess: () => {
          success();
          goBack();
        },
      },
    );
  };

  return (
    <Page
      isNarrow
      title={item ? 'Corregir' : '¿Cuánto te duró?'}
      footer={
        <SaveBar
          error={save.error}
          label={save.isPending ? 'Guardando…' : 'Guardar'}
          disabled={!isReady || save.isPending}
          onPress={send}
        />
      }
    >
      <View style={base.content}>
        <Card style={base.what}>
          <ProductImage
            url={start ? start.imageUrl : (chosen?.imageUrl ?? null)}
            size={64}
          />
          <View style={base.text}>
            <Text variant="strong" numberOfLines={3}>
              {start ? tidy(start.name) : category.name}
            </Text>
            {!start && <Text variant="small">Decinos lo que te acuerdes</Text>}
          </View>
          {!start && (
            <Button
              kind="quiet"
              label="Cambiar"
              onPress={() => {
                setChosen(null);
                setBrandId(null);
              }}
            />
          )}
        </Card>

        {!start && (
          <BrandChoice
            categoryId={category.id}
            brandId={brandId}
            onChoose={setBrandId}
          />
        )}

        <Question title="¿Sigue andando?">
          <Segmented
            label="¿Sigue andando?"
            options={[
              { id: 'yes', label: 'Sí, lo uso' },
              { id: 'no', label: 'No, ya no' },
            ]}
            selected={isWorking === null ? '' : isWorking ? 'yes' : 'no'}
            onSelect={(id) => setIsWorking(id === 'yes')}
          />
        </Question>

        {isWorking !== null && (
          <Question
            isRow
            title={isWorking ? '¿Hace cuántos años?' : '¿Cuántos años duró?'}
          >
            <Chips
              label="Años"
              options={YEARS}
              selected={years ?? -1}
              onSelect={setYears}
            />
          </Question>
        )}
        {isWorking !== null && hasMonths && (
          <Question isRow title={years === 0 ? '¿Cuántos meses?' : 'Y meses'}>
            <Chips
              label="Meses"
              options={MONTHS}
              selected={months}
              onSelect={setMonths}
            />
          </Question>
        )}
        {isWorking === false && (
          <>
            <Question title="¿Qué pasó?">
              <OptionList
                options={REASONS}
                isSelected={(id) => id === reason}
                onToggle={setReason}
              />
            </Question>
            <Question isRow title="¿En qué año?">
              <Chips
                label="En qué año"
                options={LAST_YEARS}
                selected={endYear}
                onSelect={setEndYear}
              />
            </Question>
          </>
        )}
        {item && <Remove id={item.id} />}
      </View>
    </Page>
  );
}

function Question({
  title,
  isRow,
  children,
}: {
  title: string;
  // Las opciones se corren de lado y llegan hasta el borde
  isRow?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={base.question}>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      {isRow ? <View style={base.bleed}>{children}</View> : children}
    </View>
  );
}

function CategoryChoice({
  onChoose,
}: {
  onChoose: (one: CategoryResult) => void;
}) {
  const [text, setText] = useState('');
  const settled = useDebounced(text.trim());
  const search = settled.length >= 2 ? settled : undefined;
  const { data } = useQuery(categoriesQuery(search));
  const found = data?.filter(({ kind }) => kind === 'durable');
  return (
    <Page
      isNarrow
      title="¿Qué es?"
      pinned={
        <View style={base.field}>
          <Field
            icon="magnify"
            label="Heladera, celular, taladro…"
            value={text}
            onChangeText={setText}
            onClear={() => setText('')}
          />
        </View>
      }
    >
      {!found ? (
        <SkeletonRows />
      ) : found.length === 0 ? (
        <Message
          icon="magnify-close"
          title={`No encontramos “${text.trim()}”`}
          detail="Probá con una palabra más general, como “cocina” o “auriculares”."
        />
      ) : (
        <View style={base.content}>
          <Grid
            items={found}
            keyOf={(one) => String(one.id)}
            min={98}
            render={(one) => (
              <CategoryPlate category={one} onPress={() => onChoose(one)} />
            )}
          />
        </View>
      )}
    </Page>
  );
}

function BrandChoice({
  categoryId,
  brandId,
  onChoose,
}: {
  categoryId: number;
  brandId: number | null;
  onChoose: (id: number) => void;
}) {
  const { data } = useQuery(brandsQuery(categoryId));
  return (
    <Question title="¿De qué marca?">
      {data ? (
        <View>
          <OptionList
            options={data.map(({ id, name }) => ({ id, label: tidy(name) }))}
            isSelected={(id) => id === brandId}
            onToggle={onChoose}
            searchLabel="Buscá la marca"
            first={6}
          />
          <OptionList
            options={[{ id: NO_BRAND, label: 'Otra, o no me acuerdo' }]}
            isSelected={(id) => id === brandId}
            onToggle={onChoose}
          />
        </View>
      ) : (
        <SkeletonRows />
      )}
    </Question>
  );
}

function SaveBar({
  error,
  ...button
}: {
  error: Error | null;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(bottom, space.m) }]}>
      <View style={base.save}>
        {error && (
          <Text color="bad" accessibilityLiveRegion="polite">
            {error.message}
          </Text>
        )}
        <Button {...button} />
      </View>
    </View>
  );
}

function Remove({ id }: { id: string }) {
  const remove = useRemoveItem(id);
  const [isSure, setIsSure] = useState(false);
  return (
    <View style={base.question}>
      <Button
        kind={isSure ? 'danger' : 'quiet'}
        icon="trash-can-outline"
        label={isSure ? 'Tocá de nuevo para sacarlo' : 'Sacarlo de mis cosas'}
        disabled={remove.isPending}
        onPress={() => {
          if (!isSure) return setIsSure(true);
          remove.mutate(undefined, { onSuccess: goBack });
        }}
      />
      {remove.error && <Text color="bad">{remove.error.message}</Text>}
    </View>
  );
}

const base = StyleSheet.create({
  content: { padding: space.l, paddingTop: space.s, gap: space.xl },
  what: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  text: { flex: 1, gap: 2 },
  question: { gap: space.m },
  bleed: { marginHorizontal: -space.l },
  field: { paddingHorizontal: space.l, paddingBottom: space.m },
  save: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    gap: space.s,
  },
});

const useStyles = themed((colors) => ({
  bar: {
    paddingHorizontal: space.l,
    paddingTop: space.m,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
  },
}));
