import { useState } from 'react';
import { View } from 'react-native';
import { Calendar, LocaleConfig } from 'react-native-calendars';
import {
  Button,
  ValueRow,
  displayDate,
  localDate,
  styles,
  colors,
  fonts,
} from './ui';

LocaleConfig.locales['pt-BR'] = {
  monthNames:
    'Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro'.split(
      ' ',
    ),
  monthNamesShort: 'Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' '),
  dayNames:
    'Domingo Segunda-feira Terça-feira Quarta-feira Quinta-feira Sexta-feira Sábado'.split(
      ' ',
    ),
  dayNamesShort: 'Dom Seg Ter Qua Qui Sex Sáb'.split(' '),
  today: 'Hoje',
};
LocaleConfig.defaultLocale = 'pt-BR';

export function DateField({
  label,
  value,
  onChange,
  optional,
  maximumDate,
  minimumDate,
}: {
  label: string;
  value: string;
  onChange: (date: string) => void;
  optional?: boolean;
  maximumDate?: Date;
  minimumDate?: string;
}) {
  const [open, setOpen] = useState(false);
  const maxDate = maximumDate && localDate(maximumDate);
  const current = value || localDate();
  return (
    <View>
      <ValueRow
        label={label}
        value={value ? displayDate(value) : 'DD/MM/AAAA'}
        icon="calendar-outline"
        onPress={() => setOpen(!open)}
      />
      {open && (
        <Calendar
          current={
            minimumDate && current < minimumDate
              ? minimumDate
              : maxDate && current > maxDate
                ? maxDate
                : current
          }
          minDate={minimumDate}
          maxDate={maxDate}
          disableAllTouchEventsForDisabledDays
          enableSwipeMonths
          markedDates={value ? { [value]: { selected: true } } : {}}
          style={{ borderRadius: 16, paddingBottom: 8 }}
          theme={{
            arrowColor: colors.green,
            todayTextColor: colors.green,
            selectedDayBackgroundColor: colors.green,
            monthTextColor: colors.ink,
            textMonthFontFamily: fonts.heavy,
            textDayFontFamily: fonts.semibold,
            textDayHeaderFontFamily: fonts.bold,
          }}
          onDayPress={({ dateString }) => {
            onChange(dateString);
            setOpen(false);
          }}
        />
      )}
      {optional && !!value && (
        <View style={styles.row}>
          <Button
            title="Remover data"
            size="small"
            variant="quiet"
            onPress={() => {
              onChange('');
              setOpen(false);
            }}
          />
        </View>
      )}
    </View>
  );
}
