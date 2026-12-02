import 'package:flutter/material.dart';
import 'package:reactive_forms/reactive_forms.dart';
import 'package:scimovement/api/classes.dart';
import 'package:scimovement/gen_l10n/app_localizations.dart';
import 'package:scimovement/screens/settings/widgets/form_dropdown.dart';
import 'package:scimovement/theme/theme.dart';
import 'package:scimovement/widgets/text_field.dart';

int _yearsSince(DateTime date) {
  final now = DateTime.now();
  final before =
      now.month < date.month || (now.month == date.month && now.day < date.day);
  return now.year - date.year - (before ? 1 : 0);
}

/// Birth year and injury questions, shared by profile and registration.
class InjuryFields extends StatelessWidget {
  final FormGroup form;
  final bool readOnly;

  const InjuryFields({super.key, required this.form, this.readOnly = false});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        StyledTextField(
          formControlName: 'birthYear',
          placeholder: AppLocalizations.of(context)!.birthYear,
          keyboardType: TextInputType.number,
          canEdit: !readOnly,
          disabled: readOnly,
        ),
        AppTheme.spacer,
        FormDropdown(
          form: form,
          formKey: 'injuryCompleteness',
          title: AppLocalizations.of(context)!.injuryCompleteness,
          hint: AppLocalizations.of(context)!.injuryCompleteness,
          readOnly: readOnly,
          items: [
            DropdownMenuItem(
              value: InjuryCompleteness.complete,
              child: Text(AppLocalizations.of(context)!.injuryComplete),
            ),
            DropdownMenuItem(
              value: InjuryCompleteness.incomplete,
              child: Text(AppLocalizations.of(context)!.injuryIncomplete),
            ),
            DropdownMenuItem(
              value: InjuryCompleteness.unknown,
              child: Text(AppLocalizations.of(context)!.dontKnow),
            ),
          ],
        ),
        AppTheme.spacer,
        FormDropdown(
          form: form,
          formKey: 'mobility',
          title: AppLocalizations.of(context)!.mobility,
          hint: AppLocalizations.of(context)!.mobility,
          readOnly: readOnly,
          items: [
            DropdownMenuItem(
              value: Mobility.wheelchair,
              child: Text(AppLocalizations.of(context)!.mobilityWheelchair),
            ),
            DropdownMenuItem(
              value: Mobility.walking,
              child: Text(AppLocalizations.of(context)!.mobilityWalking),
            ),
            DropdownMenuItem(
              value: Mobility.both,
              child: Text(AppLocalizations.of(context)!.mobilityBoth),
            ),
          ],
        ),
        AppTheme.spacer,
        ReactiveDatePicker<DateTime>(
          formControlName: 'injuryDate',
          firstDate: DateTime(1920),
          lastDate: DateTime.now(),
          builder: (context, picker, _) {
            final date = picker.value;
            return InkWell(
              onTap: readOnly ? null : picker.showPicker,
              child: InputDecorator(
                decoration: InputDecoration(
                  labelText: AppLocalizations.of(context)!.injuryDate,
                  border: const OutlineInputBorder(),
                  suffixIcon: const Icon(Icons.calendar_today),
                ),
                child: Text(
                  date == null
                      ? '–'
                      : '${date.toIso8601String().substring(0, 10)}  (${_yearsSince(date)} ${AppLocalizations.of(context)!.yearsSinceInjury})',
                ),
              ),
            );
          },
        ),
      ],
    );
  }
}
