import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { branchesQuery, chosenBranchesQuery } from '@/api/queries';
import type { Branch } from '@/api/types';
import { useDebounced } from '@/hooks/useDebounced';
import { usePlace } from '@/hooks/usePlace';
import { formatAddress, formatDistance } from '@/lib/format';
import { type Filters, toggleAll } from '@/lib/search';
import { space } from '@/theme';
import { BrandLogo } from './BrandLogo';
import { Field } from './Field';
import { ErrorMessage } from './Message';
import { OptionList } from './OptionList';
import { SkeletonRows } from './Skeleton';
import { Text } from './Text';

interface Props {
  filters: Filters;
  onChange: (change: Partial<Filters>) => void;
  // Cuántas se ven antes de tocar "Ver más"
  first?: number;
}

const MIN_LETTERS = 2;

// Las sucursales de cerca, o las de cualquier lado si se escribe la calle
export function BranchFilter({ filters, onChange, first }: Props) {
  const place = usePlace();
  const [text, setText] = useState('');
  const typed = useDebounced(text.trim());
  const search = typed.length >= MIN_LETTERS ? typed : undefined;
  const canList =
    search !== undefined || place.point !== null || filters.chains.length > 0;
  const { data, error, refetch } = useQuery({
    ...branchesQuery(place, filters.chains, search),
    enabled: canList,
  });
  const { data: chosen } = useQuery(chosenBranchesQuery(filters.stores, place));

  // Las elegidas siempre están a la vista, aunque queden lejos
  const list = data ?? [];
  const missing = (chosen ?? []).filter(
    ({ id }) =>
      filters.stores.includes(id) && !list.some((branch) => branch.id === id),
  );
  const branches = search === undefined ? [...missing, ...list] : list;

  return (
    <View style={styles.filter}>
      <Field
        icon="magnify"
        label="Buscá por calle o ciudad"
        value={text}
        onChangeText={setText}
        onClear={() => setText('')}
      />
      {!canList && branches.length === 0 ? (
        <Text color="soft">
          Escribí la calle o la ciudad. Si elegís dónde comprás, acá salen las
          de cerca.
        </Text>
      ) : error && !data ? (
        <ErrorMessage error={error} onRetry={() => void refetch()} />
      ) : canList && !data ? (
        <SkeletonRows count={3} />
      ) : (
        <OptionList
          isMulti
          options={branches.map(toOption)}
          first={search === undefined ? first : undefined}
          empty={
            search === undefined
              ? `No hay ninguna a ${place.km} km. Buscá por calle o ciudad.`
              : 'No hay ninguna en esa dirección.'
          }
          isSelected={(id) => filters.stores.includes(id)}
          onToggle={(id) =>
            onChange({
              stores: toggleAll(filters.stores, [id]),
              // Una sucursal no es una tienda online
              where: filters.where === 'online' ? null : filters.where,
            })
          }
        />
      )}
    </View>
  );
}

const toOption = ({ id, chain, address, locality, km }: Branch) => ({
  id,
  label: formatAddress(address, locality) ?? chain,
  detail: km === null ? chain : `${chain}, ${formatDistance(km)}`,
  picture: <BrandLogo name={chain} size={32} />,
});

const styles = StyleSheet.create({ filter: { gap: space.s } });
